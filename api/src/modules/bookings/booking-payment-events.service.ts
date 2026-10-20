import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock/clock';
import { isOverdue } from './domain/booking-deadlines';
import { BookingAction, BookingStatus } from './domain/booking-status';
import {
  BookingPayment,
  BookingPaymentKind,
  BookingPaymentStatus,
} from './entities/booking-payment.entity';
import { Booking, DepositStatus } from './entities/booking.entity';
import { BookingChangesService } from './booking-changes.service';
import { BookingExpiry, ExpiredBooking } from './booking-expiry';
import { BookingLedger } from './booking-ledger';
import { BookingNotifier } from './booking-notifier';
import { BookingTimers } from './booking-timers';
import { BookingStore } from './booking.store';
import { paymentNotFound } from './bookings.errors';
import { BookingContracts } from './ports/booking-contracts.port';
import { BookingJob } from './ports/booking-scheduler';

export type PaymentOutcome =
  'CONFIRMED' | 'ALREADY_PROCESSED' | 'REFUNDED_LATE_PAYMENT' | 'CHANGE_SETTLED';

/**
 * Entrée de MFC-06 : appelée uniquement après vérification de la transaction auprès du
 * prestataire, jamais sur la seule foi d'un webhook (RG-PAY-01). Chaque méthode est idempotente
 * (RG-PAY-02) : un second appel ne change rien.
 */
@Injectable()
export class BookingPaymentEvents {
  constructor(
    private readonly store: BookingStore,
    private readonly ledger: BookingLedger,
    private readonly expiry: BookingExpiry,
    private readonly changes: BookingChangesService,
    private readonly contracts: BookingContracts,
    private readonly notifier: BookingNotifier,
    private readonly timers: BookingTimers,
    private readonly clock: Clock,
  ) {}

  async markPaid(paymentId: string, providerReference?: string): Promise<PaymentOutcome> {
    const result = await this.store.manager.transaction(async (manager) => {
      const payment = await this.ledger.lockPayment(manager, paymentId);
      if (!payment || payment.kind !== BookingPaymentKind.Charge) throw paymentNotFound();
      if (payment.status === BookingPaymentStatus.Succeeded)
        return { outcome: 'ALREADY_PROCESSED' as const, payment };
      await manager.update(
        BookingPayment,
        { id: payment.id },
        {
          status: BookingPaymentStatus.Succeeded,
          settledAt: this.clock.now(),
          providerReference: providerReference ?? payment.providerReference,
        },
      );
      await this.store.record(
        payment.bookingId,
        {
          type: 'PAYMENT_SUCCEEDED',
          actorId: null,
          details: { paymentId, amount: payment.amount },
        },
        manager,
      );
      if (payment.changeId) return { outcome: 'CHANGE_SETTLED' as const, payment };
      const booking = await this.store.lock(manager, payment.bookingId);
      if (
        booking.status === BookingStatus.PendingPayment &&
        !isOverdue(booking, this.clock.now())
      ) {
        const confirmed = await this.store.transition({
          booking,
          action: BookingAction.ConfirmPayment,
          actorId: null,
          changes: {
            confirmedAt: this.clock.now(),
            depositStatus: booking.depositAmount > 0 ? DepositStatus.Held : null,
          },
          details: { paymentId },
          manager,
        });
        return { outcome: 'CONFIRMED' as const, payment, booking: confirmed };
      }
      const expired = await this.expiry.expireOverdueOfVehicle(manager, booking.vehicleId);
      const refund = await this.ledger.recordRefund(manager, {
        booking,
        lines: payment.lines,
        purpose: 'LATE_PAYMENT',
      });
      return { outcome: 'REFUNDED_LATE_PAYMENT' as const, payment, booking, refund, expired };
    });
    await this.after(result);
    return result.outcome;
  }

  async markFailed(paymentId: string, reason: string): Promise<void> {
    const payment = await this.ledger.getPayment(paymentId);
    if (!payment || payment.kind !== BookingPaymentKind.Charge) throw paymentNotFound();
    const claimed = await this.store.manager.update(
      BookingPayment,
      { id: paymentId, status: BookingPaymentStatus.Pending },
      {
        status: BookingPaymentStatus.Failed,
        failureReason: reason.slice(0, 100),
        settledAt: this.clock.now(),
      },
    );
    if (claimed.affected !== 1) return;
    await this.store.record(payment.bookingId, {
      type: 'PAYMENT_FAILED',
      actorId: null,
      details: { paymentId, reason },
    });
    const booking = await this.store.getById(payment.bookingId);
    if (!payment.changeId && booking.status === BookingStatus.PendingPayment) {
      await this.notifier.paymentFailed(booking);
    }
  }

  /** Remboursement ou mouvement de caution exécuté par le prestataire (MFC-06D). */
  async markSettled(paymentId: string, providerReference?: string): Promise<void> {
    const payment = await this.ledger.getPayment(paymentId);
    if (!payment || payment.kind === BookingPaymentKind.Charge) throw paymentNotFound();
    const claimed = await this.store.manager.update(
      BookingPayment,
      { id: paymentId, status: BookingPaymentStatus.Pending },
      {
        status: BookingPaymentStatus.Succeeded,
        settledAt: this.clock.now(),
        providerReference: providerReference ?? payment.providerReference,
      },
    );
    if (claimed.affected !== 1) return;
    const refund = payment.kind === BookingPaymentKind.Refund;
    await this.store.record(payment.bookingId, {
      type: refund ? 'REFUND_COMPLETED' : 'DEPOSIT_SETTLED',
      actorId: null,
      details: { paymentId, amount: payment.amount },
    });
    if (refund)
      await this.notifier.refund(await this.store.getById(payment.bookingId), payment.amount, true);
  }

  private async after(result: {
    outcome: PaymentOutcome;
    payment: BookingPayment;
    booking?: Booking;
    refund?: BookingPayment | null;
    expired?: ExpiredBooking[];
  }): Promise<void> {
    const { outcome, payment, booking } = result;
    if (outcome === 'CHANGE_SETTLED') {
      await this.changes.apply(payment.changeId!, payment);
      return;
    }
    if (outcome === 'CONFIRMED' && booking) {
      await this.timers.cancel(booking.id, BookingJob.PaymentDeadline);
      await this.timers.scheduleRental(booking);
      await this.contracts.onConfirmed(booking);
      await this.notifier.confirmed(booking);
      return;
    }
    if (outcome === 'REFUNDED_LATE_PAYMENT' && booking) {
      await this.expiry.afterExpiry(result.expired ?? []);
      if (result.refund) {
        await this.ledger.sendRefund(booking, result.refund, 'LATE_PAYMENT');
        await this.notifier.refund(booking, result.refund.amount, false);
      }
    }
  }
}
