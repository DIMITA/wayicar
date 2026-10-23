import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { conflict } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { assertCheckInOpen } from './domain/booking-deadlines';
import { BookingAction, BookingStatus } from './domain/booking-status';
import { assertMileageConsistent, extraKmCharge, HandoverReadings } from './domain/handover';
import { Booking } from './entities/booking.entity';
import { BookingNotifier } from './booking-notifier';
import { BookingTimers } from './booking-timers';
import { BookingStore } from './booking.store';
import { applyBookingRule, contractNotSigned } from './bookings.errors';
import { BookingContracts } from './ports/booking-contracts.port';
import { BookingReviews } from './ports/booking-reviews.port';
import { BookingJob } from './ports/booking-scheduler';

/**
 * Remise et restitution (MFC-05E, WF-18, WF-23). Déclenchées par la validation de l'état des lieux
 * par les deux parties (MFC-08), qui fait office de confirmation de chacune.
 */
@Injectable()
export class BookingHandoverService {
  constructor(
    private readonly store: BookingStore,
    private readonly contracts: BookingContracts,
    private readonly reviews: BookingReviews,
    private readonly notifier: BookingNotifier,
    private readonly timers: BookingTimers,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Contrôles préalables à l'état des lieux de départ, puis à sa signature. */
  async assertCanStart(booking: Booking): Promise<void> {
    if (booking.status !== BookingStatus.Confirmed) throw wrongStatus();
    applyBookingRule(() =>
      assertCheckInOpen(
        booking.startAt,
        this.clock.now(),
        this.settings.get('bookings.checkInOpensHoursBefore'),
      ),
    );
    if (!(await this.contracts.isSignedByBothParties(booking))) throw contractNotSigned();
  }

  assertCanReturn(booking: Booking, mileageKm?: number | null): void {
    if (booking.status !== BookingStatus.InProgress) throw wrongStatus();
    if (mileageKm !== undefined && mileageKm !== null && booking.checkIn) {
      applyBookingRule(() => assertMileageConsistent(booking.checkIn!.mileageKm, mileageKm));
    }
  }

  /** `manager` : transaction de la validation de l'état des lieux, qui réussit ou échoue avec. */
  async start(
    bookingId: string,
    readings: HandoverReadings,
    actorId: string,
    manager?: EntityManager,
  ): Promise<Booking> {
    const booking = manager
      ? await this.store.lock(manager, bookingId)
      : await this.store.getById(bookingId);
    await this.assertCanStart(booking);
    const started = await this.store.transition({
      booking,
      action: BookingAction.Start,
      actorId,
      changes: { checkedInAt: this.clock.now(), checkIn: readings },
      details: {
        mileageKm: readings.mileageKm,
        fuelLevelPercent: readings.fuelLevelPercent,
        inspectionId: readings.inspectionId,
      },
      manager,
    });
    await this.timers.cancel(started.id, BookingJob.CheckInReminder);
    await this.notifier.started(started);
    return started;
  }

  async complete(
    bookingId: string,
    readings: HandoverReadings,
    actorId: string,
    manager?: EntityManager,
  ): Promise<Booking> {
    const booking = manager
      ? await this.store.lock(manager, bookingId)
      : await this.store.getById(bookingId);
    this.assertCanReturn(booking, readings.mileageKm);
    const completed = await this.store.transition({
      booking,
      action: BookingAction.Complete,
      actorId,
      changes: { checkedOutAt: this.clock.now(), checkOut: readings },
      details: {
        ...extraKmCharge({
          checkInKm: booking.checkIn!.mileageKm,
          checkOutKm: readings.mileageKm,
          includedKm: booking.quote.includedKm,
          extraKmPrice: booking.quote.extraKmPrice,
        }),
        fuelLevelPercent: readings.fuelLevelPercent,
        inspectionId: readings.inspectionId,
      },
      manager,
    });
    await this.timers.cancel(completed.id, BookingJob.LateReturn);
    await this.notifier.completed(completed, this.settings.get('bookings.disputeWindowHours'));
    if (completed.depositAmount > 0) await this.timers.scheduleDepositRelease(completed);
    await this.reviews.opened(completed);
    return completed;
  }
}

const wrongStatus = () =>
  conflict(
    'BOOKING_TRANSITION_FORBIDDEN',
    "Cette action n'est pas possible au statut actuel de la réservation.",
  );
