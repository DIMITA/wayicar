import { Injectable } from '@nestjs/common';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { DomainError } from '../../common/errors/domain-error';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { KycGate, KycPurpose } from '../kyc/kyc-gate';
import { VehicleCalendarService } from '../vehicles/vehicle-calendar.service';
import { availabilityExcluding } from './domain/booking-availability';
import { paymentDeadline } from './domain/booking-deadlines';
import { paymentLines } from './domain/booking-price';
import { BookingAction, BookingParty, BookingStatus } from './domain/booking-status';
import { BookingPayment } from './entities/booking-payment.entity';
import { maskContacts } from '../messaging/domain/messaging';
import { Booking } from './entities/booking.entity';
import { BookingExpiry } from './booking-expiry';
import { BookingLedger } from './booking-ledger';
import { BookingNotifier } from './booking-notifier';
import { BookingStore } from './booking.store';
import { paymentNotExpected, renterKycInvalid, vehicleUnavailable } from './bookings.errors';
import { BookingDecisionDto, RefuseDto } from './bookings.dto';
import { priceOf } from './bookings.view';
import { PayerInput } from './ports/booking-payments.port';
import { BookingJob, BookingScheduler } from './ports/booking-scheduler';

/**
 * Validation par le propriétaire (MFC-05B) et demande de paiement après l'accord (D-002).
 * L'administration peut forcer une décision (MFC-05B §9) : actorParty = ADMIN.
 */
@Injectable()
export class BookingDecisionService {
  constructor(
    private readonly store: BookingStore,
    private readonly expiry: BookingExpiry,
    private readonly ledger: BookingLedger,
    private readonly calendar: VehicleCalendarService,
    private readonly kyc: KycGate,
    private readonly notifier: BookingNotifier,
    private readonly scheduler: BookingScheduler,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async accept(user: AuthUser, id: string, dto: BookingDecisionDto): Promise<Booking> {
    const booking = await this.load(id);
    this.store.assertParty(booking, user, [BookingParty.Owner]);
    return this.doAccept(booking, user.id, dto);
  }

  async refuse(user: AuthUser, id: string, dto: RefuseDto): Promise<Booking> {
    const booking = await this.load(id);
    this.store.assertParty(booking, user, [BookingParty.Owner]);
    return this.doRefuse(booking, user.id, dto);
  }

  async forceAccept(actorId: string, id: string, dto: BookingDecisionDto): Promise<Booking> {
    return this.doAccept(await this.load(id), actorId, dto, BookingParty.Admin);
  }

  async forceRefuse(actorId: string, id: string, dto: RefuseDto): Promise<Booking> {
    return this.doRefuse(await this.load(id), actorId, dto, BookingParty.Admin);
  }

  /** Lance (ou reprend) le paiement attendu : réservation acceptée ou instantanée. */
  async requestPayment(user: AuthUser, id: string, payer: PayerInput): Promise<BookingPayment> {
    const booking = await this.load(id);
    this.store.assertParty(booking, user, [BookingParty.Renter]);
    if (booking.status !== BookingStatus.PendingPayment) throw paymentNotExpected();
    const payment = await this.ledger.charge({
      booking,
      amount: booking.totalAmount,
      lines: paymentLines(priceOf(booking)),
      purpose: 'BOOKING',
      expiresAt: booking.paymentDeadline!,
      payer,
    });
    await this.store.record(booking.id, {
      type: 'PAYMENT_REQUESTED',
      actorId: user.id,
      details: { paymentId: payment.id, amount: payment.amount },
    });
    return payment;
  }

  private async doAccept(
    booking: Booking,
    actorId: string,
    dto: BookingDecisionDto,
    actorParty = BookingParty.Owner,
  ): Promise<Booking> {
    await this.assertStillBookable(booking);
    const now = this.clock.now();
    const accepted = await this.store.transition({
      booking,
      action: BookingAction.Accept,
      actorId,
      changes: {
        acceptedAt: now,
        ownerMessage: dto.message ? maskContacts(dto.message).text : null,
        paymentDeadline: paymentDeadline(
          now,
          booking.startAt,
          this.settings.get('bookings.paymentDeadlineMinutes'),
        ),
      },
      details: { by: actorParty },
    });
    await this.scheduler.cancel(BookingJob.OwnerResponse, booking.id);
    await this.scheduler.schedule({
      job: BookingJob.PaymentDeadline,
      targetId: booking.id,
      runAt: accepted.paymentDeadline!,
    });
    await this.notifier.paymentRequired(accepted, NotificationTemplate.BookingAccepted);
    return accepted;
  }

  private async doRefuse(
    booking: Booking,
    actorId: string,
    dto: RefuseDto,
    actorParty = BookingParty.Owner,
  ): Promise<Booking> {
    const refused = await this.store.transition({
      booking,
      action: BookingAction.Refuse,
      actorId,
      changes: {
        refusedAt: this.clock.now(),
        refusalReason: dto.reason ?? 'OTHER',
        ownerMessage: dto.message ? maskContacts(dto.message).text : null,
      },
      details: { by: actorParty, reason: dto.reason ?? 'OTHER' },
    });
    await this.scheduler.cancel(BookingJob.OwnerResponse, booking.id);
    await this.notifier.refused(refused);
    return refused;
  }

  /**
   * MFC-05B §4 : KYC du locataire toujours valide, véhicule toujours réservable. Le créneau, lui,
   * est déjà tenu par la demande.
   */
  private async assertStillBookable(booking: Booking): Promise<void> {
    if (booking.status !== BookingStatus.PendingOwner) return;
    try {
      await this.kyc.assertVerified(booking.renterId, KycPurpose.Booking);
    } catch (error) {
      if (error instanceof DomainError && error.code === 'KYC_REQUIRED') throw renterKycInvalid();
      throw error;
    }
    const availability = availabilityExcluding(
      await this.calendar.checkAvailability(booking.vehicleId, booking.startAt, booking.endAt),
      booking.id,
    );
    if (!availability.available) throw vehicleUnavailable(availability.reasons);
  }

  private async load(id: string): Promise<Booking> {
    return this.expiry.refresh(await this.store.getById(id));
  }
}
