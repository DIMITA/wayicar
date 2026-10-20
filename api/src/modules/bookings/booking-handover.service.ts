import { Injectable } from '@nestjs/common';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { assertCheckInOpen } from './domain/booking-deadlines';
import { BookingAction, BookingParty, BookingStatus } from './domain/booking-status';
import {
  assertMileageConsistent,
  extraKmCharge,
  HandoverParty,
  HandoverState,
  submitReadings,
} from './domain/handover';
import { Booking } from './entities/booking.entity';
import { BookingDisputeService } from './booking-dispute.service';
import { BookingNotifier } from './booking-notifier';
import { BookingTimers } from './booking-timers';
import { BookingStore } from './booking.store';
import { applyBookingRule, contractNotSigned, inspectionIncomplete } from './bookings.errors';
import { CheckOutDto, ReadingsDto } from './bookings.dto';
import { BookingContracts } from './ports/booking-contracts.port';
import { BookingInspections, InspectionPhase } from './ports/booking-inspections.port';
import { BookingJob } from './ports/booking-scheduler';
import { conflict } from '../../common/errors/domain-error';

/**
 * Check-in et check-out (MFC-05E, WF-17, WF-18, WF-23) : relevés validés par les deux parties.
 * Photos guidées et comparaison automatique : MFC-08, derrière BookingInspections.
 */
@Injectable()
export class BookingHandoverService {
  constructor(
    private readonly store: BookingStore,
    private readonly contracts: BookingContracts,
    private readonly inspections: BookingInspections,
    private readonly disputes: BookingDisputeService,
    private readonly notifier: BookingNotifier,
    private readonly timers: BookingTimers,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async checkIn(user: AuthUser, id: string, dto: ReadingsDto): Promise<Booking> {
    const booking = await this.store.getById(id);
    const party = this.handoverParty(booking, user);
    if (booking.status !== BookingStatus.Confirmed) throw this.wrongStatus();
    applyBookingRule(() =>
      assertCheckInOpen(
        booking.startAt,
        this.clock.now(),
        this.settings.get('bookings.checkInOpensHoursBefore'),
      ),
    );
    if (!(await this.contracts.isSignedByBothParties(booking))) throw contractNotSigned();
    await this.assertInspection(booking.id, 'CHECK_IN');
    const { booking: updated, complete, state } = await this.submit(booking, 'checkIn', party, dto);
    if (!complete) {
      await this.notifier.handoverToConfirm(
        updated,
        'CHECK_IN',
        state,
        this.otherUser(updated, party),
      );
      return updated;
    }
    const started = await this.store.transition({
      booking: updated,
      action: BookingAction.Start,
      actorId: user.id,
      changes: { checkedInAt: this.clock.now() },
      details: { mileageKm: state.mileageKm, fuelLevelPercent: state.fuelLevelPercent },
    });
    await this.timers.cancel(started.id, BookingJob.CheckInReminder);
    await this.notifier.started(started);
    return started;
  }

  async checkOut(user: AuthUser, id: string, dto: CheckOutDto): Promise<Booking> {
    const booking = await this.store.getById(id);
    const party = this.handoverParty(booking, user);
    if (booking.status !== BookingStatus.InProgress) throw this.wrongStatus();
    applyBookingRule(() => assertMileageConsistent(booking.checkIn!.mileageKm, dto.mileageKm));
    await this.assertInspection(booking.id, 'CHECK_OUT');
    const {
      booking: updated,
      complete,
      state,
    } = await this.submit(booking, 'checkOut', party, dto);
    if (!complete) {
      await this.notifier.handoverToConfirm(
        updated,
        'CHECK_OUT',
        state,
        this.otherUser(updated, party),
      );
      return updated;
    }
    const mileage = extraKmCharge({
      checkInKm: booking.checkIn!.mileageKm,
      checkOutKm: state.mileageKm,
      includedKm: booking.quote.includedKm,
      extraKmPrice: booking.quote.extraKmPrice,
    });
    const completed = await this.store.transition({
      booking: updated,
      action: BookingAction.Complete,
      actorId: user.id,
      changes: { checkedOutAt: this.clock.now() },
      details: {
        ...mileage,
        fuelLevelPercent: state.fuelLevelPercent,
        damageReportedBy: state.damageReportedBy,
      },
    });
    await this.timers.cancel(completed.id, BookingJob.LateReturn);
    await this.notifier.completed(completed, this.settings.get('bookings.disputeWindowHours'));
    if (state.damageReportedBy.length) {
      return this.disputes.openFromCheckOut(completed, user.id, state.notes);
    }
    if (completed.depositAmount > 0) await this.timers.scheduleDepositRelease(completed);
    return completed;
  }

  private async submit(
    booking: Booking,
    field: 'checkIn' | 'checkOut',
    party: HandoverParty,
    dto: CheckOutDto,
  ): Promise<{ booking: Booking; complete: boolean; state: HandoverState }> {
    return this.store.manager.transaction(async (manager) => {
      const locked = await this.store.lock(manager, booking.id);
      if (locked.status !== booking.status) throw this.wrongStatus();
      const { state, complete } = applyBookingRule(() =>
        submitReadings(locked[field], party, dto, this.clock.now()),
      );
      await manager.update(Booking, { id: booking.id }, { [field]: state });
      await this.store.record(
        booking.id,
        {
          type: field === 'checkIn' ? 'CHECK_IN_SUBMITTED' : 'CHECK_OUT_SUBMITTED',
          actorId: party === BookingParty.Renter ? booking.renterId : booking.ownerId,
          details: {
            by: party,
            mileageKm: dto.mileageKm,
            fuelLevelPercent: dto.fuelLevelPercent,
            damageReported: dto.damageReported ?? false,
          },
        },
        manager,
      );
      return { booking: await this.store.getById(booking.id, manager), complete, state };
    });
  }

  private handoverParty(booking: Booking, user: AuthUser): HandoverParty {
    return this.store.assertParty(booking, user, [
      BookingParty.Renter,
      BookingParty.Owner,
    ]) as HandoverParty;
  }

  private otherUser(booking: Booking, party: HandoverParty): string {
    return party === BookingParty.Renter ? booking.ownerId : booking.renterId;
  }

  private async assertInspection(bookingId: string, phase: InspectionPhase): Promise<void> {
    if (!(await this.inspections.isComplete(bookingId, phase))) throw inspectionIncomplete();
  }

  private wrongStatus() {
    return conflict(
      'BOOKING_TRANSITION_FORBIDDEN',
      "Cette action n'est pas possible au statut actuel de la réservation.",
    );
  }
}
