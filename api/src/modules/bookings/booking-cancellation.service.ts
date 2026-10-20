import { Injectable } from '@nestjs/common';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { hoursBetween } from './domain/booking-deadlines';
import { PaymentLineKind } from './domain/booking-price';
import { BookingAction, BookingParty, BookingStatus } from './domain/booking-status';
import { CancellationOutcome, cancellationOutcome } from './domain/cancellation';
import { BookingPayment } from './entities/booking-payment.entity';
import { Booking, DepositStatus } from './entities/booking.entity';
import { BookingChangesService } from './booking-changes.service';
import { BookingExpiry } from './booking-expiry';
import { BookingLedger } from './booking-ledger';
import { BookingNotifier } from './booking-notifier';
import { BookingTimers } from './booking-timers';
import { BookingStore } from './booking.store';
import { applyBookingRule } from './bookings.errors';
import { AdminCancelDto, CancelDto } from './bookings.dto';
import { BookingContracts } from './ports/booking-contracts.port';

interface CancelOptions {
  forceMajeure?: boolean;
  adminRefundPercent?: number | null;
}

/**
 * Annulation et remboursement (MFC-05D, WF-21, WF-22). Le montant est calculé ici selon la
 * politique figée à la réservation ; MFC-06 exécute le remboursement.
 */
@Injectable()
export class BookingCancellationService {
  constructor(
    private readonly store: BookingStore,
    private readonly expiry: BookingExpiry,
    private readonly ledger: BookingLedger,
    private readonly changes: BookingChangesService,
    private readonly notifier: BookingNotifier,
    private readonly timers: BookingTimers,
    private readonly contracts: BookingContracts,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Frais et remboursement estimés avant confirmation (WF-21 étape 130, MFC-05D §9). */
  async preview(user: AuthUser, id: string) {
    const booking = await this.expiry.refresh(await this.store.getById(id));
    const { party } = this.store.viewerOf(booking, user);
    return {
      bookingId: booking.id,
      status: booking.status,
      cancellable: this.cancellable(booking),
      policy: booking.cancellationPolicy,
      tiers: booking.cancellationTiers,
      hoursBeforeStart: Math.floor(hoursBetween(this.clock.now(), booking.startAt)),
      outcome: this.outcome(
        booking,
        party === BookingParty.Admin ? BookingParty.Renter : party,
        {},
      ),
    };
  }

  async cancel(user: AuthUser, id: string, dto: CancelDto): Promise<Booking> {
    const booking = await this.expiry.refresh(await this.store.getById(id));
    const party = this.store.assertParty(booking, user, [BookingParty.Renter, BookingParty.Owner]);
    return this.doCancel(booking, party, user.id, dto, {});
  }

  /** Annulation administrative, dérogation ou force majeure (MFC-05D §9). */
  async forceCancel(actorId: string, id: string, dto: AdminCancelDto): Promise<Booking> {
    const booking = await this.expiry.refresh(await this.store.getById(id));
    return this.doCancel(booking, BookingParty.Admin, actorId, dto, {
      forceMajeure: dto.forceMajeure,
      adminRefundPercent: dto.refundPercent ?? null,
    });
  }

  private async doCancel(
    booking: Booking,
    party: BookingParty,
    actorId: string,
    dto: CancelDto,
    options: CancelOptions,
  ): Promise<Booking> {
    const outcome = this.outcome(booking, party, options);
    const paid = booking.status === BookingStatus.Confirmed;
    let refund: BookingPayment | null = null;
    const cancelled = await this.store.transition({
      booking,
      action: BookingAction.Cancel,
      actorId,
      changes: {
        cancelledAt: this.clock.now(),
        cancelledBy: party,
        cancellationReason: dto.reason,
        cancellationOutcome: outcome,
        ...(paid && booking.depositAmount > 0 && { depositStatus: DepositStatus.Refunded }),
      },
      details: {
        by: party,
        reason: dto.reason,
        message: dto.message ?? null,
        refundPercent: outcome.refundPercent,
        refundTotal: outcome.refund.total,
        ownerPenaltyAmount: outcome.ownerPenaltyAmount,
        forceMajeure: options.forceMajeure ?? false,
      },
      alongside: async (manager) => {
        await this.changes.cancelOpen(manager, booking.id);
        refund = await this.ledger.recordRefund(manager, {
          booking,
          purpose: 'CANCELLATION',
          lines: [
            { kind: PaymentLineKind.Rental, amount: outcome.refund.rental },
            { kind: PaymentLineKind.ServiceFee, amount: outcome.refund.serviceFee },
            { kind: PaymentLineKind.Deposit, amount: outcome.refund.deposit },
          ],
        });
      },
    });
    await this.ledger.cancelPending(booking.id);
    await this.timers.cancelAll(booking.id);
    const sent = refund as BookingPayment | null;
    if (sent) await this.ledger.sendRefund(cancelled, sent, `CANCELLATION_${party}`);
    await this.notifier.cancelled(cancelled, party, outcome);
    await this.contracts.onCancelled(cancelled);
    return cancelled;
  }

  private outcome(
    booking: Booking,
    party: BookingParty,
    options: CancelOptions,
  ): CancellationOutcome {
    return applyBookingRule(() =>
      cancellationOutcome({
        by: party,
        paid: booking.status === BookingStatus.Confirmed,
        amounts: {
          subtotal: booking.subtotal,
          serviceFee: booking.serviceFeeAmount,
          deposit: booking.depositAmount,
        },
        tiers: booking.cancellationTiers,
        hoursBeforeStart: hoursBetween(this.clock.now(), booking.startAt),
        refundServiceFeeOnRenterCancellation: this.settings.get(
          'bookings.refundServiceFeeOnRenterCancellation',
        ),
        ownerPenaltyPercent: this.settings.get('bookings.ownerCancellationPenaltyPercent'),
        forceMajeure: options.forceMajeure,
        adminRefundPercent: options.adminRefundPercent,
      }),
    );
  }

  private cancellable(booking: Booking): boolean {
    return [
      BookingStatus.PendingOwner,
      BookingStatus.PendingPayment,
      BookingStatus.Confirmed,
    ].includes(booking.status);
  }
}
