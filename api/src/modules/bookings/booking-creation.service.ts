import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'node:crypto';
import { Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { KycGate, KycPurpose } from '../kyc/kyc-gate';
import { isReadyForFirstBooking } from '../users/domain/profile-completeness';
import { User, UserStatus } from '../users/entities/user.entity';
import { UnavailabilityReason } from '../vehicles/domain/vehicle-calendar';
import { Quote } from '../vehicles/domain/vehicle-pricing';
import { isPubliclyVisible } from '../vehicles/domain/vehicle-status';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehicleCalendarService } from '../vehicles/vehicle-calendar.service';
import { VehiclePricingService } from '../vehicles/vehicle-pricing.service';
import { VehicleStore } from '../vehicles/vehicle.store';
import { vehicleNotFound } from '../vehicles/vehicles.errors';
import { conflictReasons } from './domain/booking-availability';
import {
  ownerResponseDeadline,
  paymentDeadline,
  validateBookingPeriod,
} from './domain/booking-deadlines';
import { BookingPrice, bookingPrice, paymentLines } from './domain/booking-price';
import { initialStatus } from './domain/booking-status';
import { CancellationPolicy, RefundTier, validateTiers } from './domain/cancellation';
import { Booking, FrozenQuote } from './entities/booking.entity';
import { BookingExpiry, ExpiredBooking } from './booking-expiry';
import { BookingNotifier } from './booking-notifier';
import { BookingStore } from './booking.store';
import {
  applyBookingRule,
  isExclusionViolation,
  ownVehicle,
  priceChanged,
  profileIncomplete,
  vehicleUnavailable,
} from './bookings.errors';
import { BookingQuoteDto, CreateBookingDto } from './bookings.dto';
import { BookingJob, BookingScheduler } from './ports/booking-scheduler';

const REFERENCE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** « WC-7K3M9QXA » : lisible au téléphone, sans I, L, O ni U (base32 de Crockford). */
export function newReference(): string {
  const code = Array.from({ length: 8 }, () => REFERENCE_ALPHABET[randomInt(32)]).join('');
  return `WC-${code}`;
}

export function freezeQuote(quote: Quote, vehicle: Vehicle): FrozenQuote {
  return {
    days: quote.days,
    dayLines: quote.dayLines,
    baseAmount: quote.baseAmount,
    promotionDiscount: quote.promotionDiscount,
    longDurationDiscountPercent: quote.longDurationDiscountPercent,
    longDurationDiscount: quote.longDurationDiscount,
    options: quote.options,
    includedKm: quote.includedKm,
    extraKmPrice: vehicle.extraKmPrice,
  };
}

interface PricedRequest {
  vehicle: Vehicle;
  startAt: Date;
  endAt: Date;
  options: string[];
  quote: Quote;
  price: BookingPrice;
  policy: CancellationPolicy;
  tiers: RefundTier[];
}

/** Devis et création d'une demande de réservation (MFC-05A, WF-11, WF-12). */
@Injectable()
export class BookingCreationService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly store: BookingStore,
    private readonly vehicles: VehicleStore,
    private readonly calendar: VehicleCalendarService,
    private readonly pricing: VehiclePricingService,
    private readonly kyc: KycGate,
    private readonly expiry: BookingExpiry,
    private readonly notifier: BookingNotifier,
    private readonly scheduler: BookingScheduler,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /**
   * Prix final détaillé avant confirmation (MFC-05 §5 étape 3), politique d'annulation comprise
   * (RG-BOOK-06 : visible avant paiement).
   */
  async quote(dto: BookingQuoteDto) {
    const request = await this.price(dto);
    const { available, reasons } = await this.calendar.checkAvailability(
      request.vehicle.id,
      request.startAt,
      request.endAt,
    );
    return {
      vehicleId: request.vehicle.id,
      startAt: request.startAt,
      endAt: request.endAt,
      instantBooking: request.vehicle.instantBooking,
      available,
      unavailableReasons: reasons,
      quote: freezeQuote(request.quote, request.vehicle),
      price: { ...this.renterPrice(request.price), lines: paymentLines(request.price) },
      cancellation: { policy: request.policy, tiers: request.tiers },
      ownerResponseHours: request.vehicle.instantBooking
        ? null
        : this.settings.get('bookings.ownerResponseHours'),
      paymentDeadlineMinutes: this.settings.get('bookings.paymentDeadlineMinutes'),
    };
  }

  async create(renterId: string, dto: CreateBookingDto): Promise<Booking> {
    const request = await this.price(dto);
    const { vehicle } = request;
    if (vehicle.ownerId === renterId) throw ownVehicle();
    await this.kyc.assertVerified(renterId, KycPurpose.Booking);
    await this.assertProfileReady(renterId);
    await this.assertOwnerActive(vehicle);
    if (
      dto.expectedTotalAmount !== undefined &&
      dto.expectedTotalAmount !== request.price.totalAmount
    ) {
      throw priceChanged(request.price.totalAmount);
    }
    const { booking, expired } = await this.insert(renterId, dto, request);
    await this.expiry.afterExpiry(expired);
    await this.afterCreation(booking);
    return booking;
  }

  /** Disponibilité revérifiée sous verrou du véhicule ; la contrainte d'exclusion tranche en dernier (BR-03). */
  private async insert(
    renterId: string,
    dto: CreateBookingDto,
    request: PricedRequest,
  ): Promise<{ booking: Booking; expired: ExpiredBooking[] }> {
    const now = this.clock.now();
    const { vehicle, price } = request;
    const availability = await this.calendar.checkAvailability(
      vehicle.id,
      request.startAt,
      request.endAt,
    );
    if (!availability.available) throw vehicleUnavailable(availability.reasons);
    try {
      return await this.store.manager.transaction(async (manager) => {
        await this.vehicles.lock(manager, vehicle.id);
        const expired = await this.expiry.expireOverdueOfVehicle(manager, vehicle.id);
        const conflicts = await this.calendar.conflicts(manager, vehicle.id, request);
        if (conflicts.length) throw vehicleUnavailable(conflictReasons(conflicts));
        const instant = vehicle.instantBooking;
        const saved = await manager.save(
          manager.create(Booking, {
            reference: newReference(),
            vehicleId: vehicle.id,
            renterId,
            ownerId: vehicle.ownerId,
            status: initialStatus(instant),
            startAt: request.startAt,
            endAt: request.endAt,
            instantBooking: instant,
            options: request.options,
            renterMessage: dto.message ?? null,
            ...this.amounts(price),
            quote: freezeQuote(request.quote, vehicle),
            cancellationPolicy: request.policy,
            cancellationTiers: request.tiers,
            renterTermsAcceptedAt: now,
            acceptedAt: instant ? now : null,
            responseDeadline: instant
              ? null
              : ownerResponseDeadline(
                  now,
                  request.startAt,
                  this.settings.get('bookings.ownerResponseHours'),
                ),
            paymentDeadline: instant
              ? paymentDeadline(
                  now,
                  request.startAt,
                  this.settings.get('bookings.paymentDeadlineMinutes'),
                )
              : null,
          }),
        );
        await this.store.record(
          saved.id,
          {
            type: 'CREATED',
            actorId: renterId,
            toStatus: saved.status,
            details: { instantBooking: instant, totalAmount: saved.totalAmount },
          },
          manager,
        );
        return { booking: saved, expired };
      });
    } catch (error) {
      if (isExclusionViolation(error, 'ex_bookings_vehicle_period')) {
        throw vehicleUnavailable([UnavailabilityReason.Booked]);
      }
      throw error;
    }
  }

  private async afterCreation(booking: Booking): Promise<void> {
    if (booking.instantBooking) {
      await this.scheduler.schedule({
        job: BookingJob.PaymentDeadline,
        targetId: booking.id,
        runAt: booking.paymentDeadline!,
      });
      await this.notifier.paymentRequired(booking);
      return;
    }
    await this.scheduler.schedule({
      job: BookingJob.OwnerResponse,
      targetId: booking.id,
      runAt: booking.responseDeadline!,
    });
    await this.notifier.requested(booking);
  }

  private async price(dto: BookingQuoteDto): Promise<PricedRequest> {
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    applyBookingRule(() =>
      validateBookingPeriod({ startAt, endAt }, this.clock.now(), {
        minLeadMinutes: this.settings.get('bookings.minLeadMinutes'),
        horizonDays: this.settings.get('vehicles.calendarHorizonDays'),
      }),
    );
    const vehicle = await this.vehicles.getById(dto.vehicleId);
    if (!isPubliclyVisible(vehicle.status)) throw vehicleNotFound();
    const options = [...new Set(dto.options ?? [])];
    const quote = await this.pricing.priceFor(vehicle, startAt, endAt, options);
    const price = applyBookingRule(() =>
      bookingPrice({
        quote,
        depositAmount: vehicle.depositAmount,
        commissionPercent: this.settings.get('payments.commissionPercent'),
        renterServiceFeePercent: this.settings.get('payments.renterServiceFeePercent'),
      }),
    );
    const policy =
      vehicle.cancellationPolicy ?? this.settings.get('bookings.defaultCancellationPolicy');
    const tiers = applyBookingRule(() =>
      validateTiers(this.settings.get('bookings.cancellationPolicies')[policy] ?? []),
    );
    return { vehicle, startAt, endAt, options, quote, price, policy, tiers };
  }

  private amounts(price: BookingPrice) {
    return {
      currency: price.currency,
      rentalAmount: price.rentalAmount,
      optionsAmount: price.optionsAmount,
      subtotal: price.subtotal,
      renterServiceFeePercent: price.renterServiceFeePercent,
      serviceFeeAmount: price.serviceFeeAmount,
      depositAmount: price.depositAmount,
      totalAmount: price.totalAmount,
      commissionPercent: price.commissionPercent,
      commissionAmount: price.commissionAmount,
      ownerPayoutAmount: price.ownerPayoutAmount,
    };
  }

  private renterPrice(price: BookingPrice) {
    return {
      currency: price.currency,
      rentalAmount: price.rentalAmount,
      optionsAmount: price.optionsAmount,
      subtotal: price.subtotal,
      serviceFeeAmount: price.serviceFeeAmount,
      depositAmount: price.depositAmount,
      totalAmount: price.totalAmount,
    };
  }

  /** RM-PROF-004, ACC-PROF-003, BR-01 (e-mail vérifié avant toute réservation). */
  private async assertProfileReady(renterId: string): Promise<void> {
    const user = await this.users.findOneByOrFail({ id: renterId });
    const { ready, missing } = isReadyForFirstBooking({
      ...user,
      emailVerified: !!user.emailVerifiedAt,
    });
    if (!ready) throw profileIncomplete(missing);
  }

  private async assertOwnerActive(vehicle: Vehicle): Promise<void> {
    const owner = await this.users.findOneBy({ id: vehicle.ownerId });
    if (owner?.status !== UserStatus.Active) {
      throw vehicleUnavailable([UnavailabilityReason.OwnerNotVerified]);
    }
  }
}
