import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, IsNull, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { BookingPaymentEvents } from '../bookings/booking-payment-events.service';
import { Booking } from '../bookings/entities/booking.entity';
import {
  ChargeDecision,
  ChargeStatus,
  isOpenCharge,
  ObservedTransaction,
  ProviderStatus,
  reconcileCharge,
} from './domain/charge-status';
import { chargePosting, netSubtotal } from './domain/ledger';
import { ReceiptType } from './domain/receipt';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { InvoicingService } from './invoicing.service';
import { PaymentAnomalies } from './payment-anomalies';
import { PaymentLedger } from './payment-ledger';
import { transactionNotFound } from './payments.errors';
import { PaymentJob, PaymentScheduler } from './ports/payment-scheduler';
import { PaymentProvider, ProviderOperation } from './providers/payment-provider';
import { ReceiptsService } from './receipts.service';
import { PaymentVerifier } from './wallet/wallet-rail';

const CAPTURED = [ChargeStatus.Succeeded, ChargeStatus.PartiallyRefunded, ChargeStatus.Refunded];

/** Issue transmise à la réservation, ou état d'attente. */
export type ChargeOutcome =
  | 'CONFIRMED'
  | 'ALREADY_PROCESSED'
  | 'REFUNDED_LATE_PAYMENT'
  | 'CHANGE_SETTLED'
  | 'FAILED'
  | 'PENDING'
  | 'UNVERIFIED';

export interface ChargeSync {
  status: ChargeStatus;
  outcome: ChargeOutcome;
}

/**
 * Vérifie un encaissement auprès du prestataire et applique son statut (RG-PAY-01, RG-PAY-02) :
 * verrou de la ligne, transition du domaine, écriture comptable et reçu dans la même transaction,
 * puis rappel idempotent de la réservation. Un rappel perdu est rejoué par le balayage.
 */
@Injectable()
export class ChargeReconciler {
  private readonly logger = new Logger('ChargeReconciler');

  constructor(
    @InjectRepository(PaymentTransaction)
    private readonly transactions: Repository<PaymentTransaction>,
    private readonly provider: PaymentProvider,
    private readonly verifier: PaymentVerifier,
    private readonly ledger: PaymentLedger,
    private readonly receipts: ReceiptsService,
    private readonly invoices: InvoicingService,
    private readonly events: BookingPaymentEvents,
    private readonly anomalies: PaymentAnomalies,
    private readonly scheduler: PaymentScheduler,
    private readonly clock: Clock,
  ) {}

  async sync(transactionId: string): Promise<ChargeSync> {
    const transaction = await this.transactions.findOneBy({ id: transactionId });
    if (!transaction) throw transactionNotFound();
    // Sans référence, rien n'a été payé dans l'application : seule l'échéance peut clore la session.
    let observed: ObservedTransaction = {
      status: ProviderStatus.Pending,
      amount: transaction.amount,
      currency: transaction.currency,
    };
    if (transaction.providerReference) {
      try {
        observed = await this.verifier.fetch(
          ProviderOperation.Charge,
          transaction.providerReference,
        );
      } catch (error) {
        this.logger.warn(`Vérification de ${transaction.id} impossible : ${String(error)}`);
        return { status: transaction.status, outcome: 'UNVERIFIED' };
      }
    }
    const { decision, current } = await this.apply(transactionId, observed);
    if (decision.effect === 'ANOMALY') {
      await this.anomalies.record({
        operation: ProviderOperation.Charge,
        id: current.id,
        status: current.status,
        observed,
        expectedAmount: current.amount,
      });
    }
    if (decision.effect === 'TIMED_OUT' && current.providerReference)
      await this.cancelAtProvider(current);
    if (isOpenCharge(current.status) && current.expiresAt > this.clock.now()) {
      await this.scheduler.schedule({
        job: PaymentJob.VerifyCharge,
        targetId: current.id,
        runAt: current.expiresAt,
      });
    }
    return { status: current.status, outcome: await this.deliver(current) };
  }

  /** Transmet l'issue à la réservation si ce n'est pas déjà fait (idempotent côté MFC-05). */
  async deliver(transaction: PaymentTransaction): Promise<ChargeOutcome> {
    if (transaction.outcomeDeliveredAt) return 'ALREADY_PROCESSED';
    let outcome: ChargeOutcome;
    if (CAPTURED.includes(transaction.status)) {
      outcome = await this.events.markPaid(
        transaction.bookingPaymentId,
        transaction.providerReference ?? undefined,
      );
    } else if (transaction.status === ChargeStatus.Failed) {
      await this.events.markFailed(
        transaction.bookingPaymentId,
        transaction.failureReason ?? 'PROVIDER_DECLINED',
      );
      outcome = 'FAILED';
    } else {
      return 'PENDING';
    }
    await this.transactions.update(
      { id: transaction.id, outcomeDeliveredAt: IsNull() },
      { outcomeDeliveredAt: this.clock.now() },
    );
    return outcome;
  }

  /** Issues terminées mais non transmises (panne entre la validation et le rappel). */
  async undelivered(): Promise<PaymentTransaction[]> {
    return this.transactions.findBy({
      outcomeDeliveredAt: IsNull(),
      status: In([...CAPTURED, ChargeStatus.Failed]),
    });
  }

  private apply(
    transactionId: string,
    observed: ObservedTransaction,
  ): Promise<{ decision: ChargeDecision; current: PaymentTransaction }> {
    return this.transactions.manager.transaction(async (manager) => {
      const locked = await manager
        .getRepository(PaymentTransaction)
        .createQueryBuilder('charge')
        .setLock('pessimistic_write')
        .where('charge.id = :transactionId', { transactionId })
        .getOneOrFail();
      const now = this.clock.now();
      const decision = reconcileCharge(locked.status, observed, locked, {
        expired: locked.expiresAt.getTime() <= now.getTime(),
      });
      const changes: Partial<PaymentTransaction> = { lastCheckedAt: now };
      if (decision.effect === 'PAID') {
        // Encaissement tardif d'une session échue ou annulée : la réservation doit l'apprendre.
        Object.assign(changes, {
          succeededAt: now,
          outcomeDeliveredAt: null,
          providerFee: observed.fees ?? 0,
        });
      }
      if (decision.effect === 'FAILED') {
        changes.closedAt = now;
        changes.failureReason = (observed.failureReason ?? 'PROVIDER_DECLINED').slice(0, 100);
      }
      if (decision.effect === 'TIMED_OUT') {
        // La réservation expire d'elle-même à la même échéance : aucun rappel « paiement refusé ».
        Object.assign(changes, {
          closedAt: now,
          failureReason: 'TIMEOUT',
          outcomeDeliveredAt: now,
        });
      }
      if (decision.status !== locked.status) changes.status = decision.status;
      await manager.update(PaymentTransaction, { id: locked.id }, changes);
      const current = { ...locked, ...changes };
      if (decision.effect === 'PAID') await this.recordCapture(manager, current);
      return { decision, current };
    });
  }

  private async recordCapture(manager: EntityManager, charge: PaymentTransaction): Promise<void> {
    const booking = await manager.findOneByOrFail(Booking, { id: charge.bookingId });
    await this.ledger.post(manager, {
      key: `CHARGE:${charge.id}`,
      type: 'CHARGE',
      bookingId: booking.id,
      sourceId: charge.id,
      lockKey: `ledger:${booking.id}`,
      build: (previous) =>
        chargePosting(
          { bookingId: booking.id, ownerId: booking.ownerId, renterId: booking.renterId },
          {
            lines: charge.lines,
            commissionPercent: booking.commissionPercent,
            netSubtotalBefore: netSubtotal(previous),
            providerFee: charge.providerFee,
          },
        ),
    });
    await this.receipts.issue(manager, {
      type: ReceiptType.PaymentReceipt,
      userId: charge.payerId,
      bookingId: booking.id,
      sourceId: charge.id,
      amount: charge.amount,
      details: {
        bookingReference: booking.reference,
        lines: charge.lines,
        method: charge.method,
        operator: charge.operator,
        phoneMasked: charge.payerPhoneMasked,
        providerReference: charge.providerReference,
      },
    });
    await this.invoices.onCharge(manager, booking, charge);
  }

  private async cancelAtProvider(charge: PaymentTransaction): Promise<void> {
    try {
      await this.provider.cancelCharge(charge.providerReference!);
    } catch (error) {
      this.logger.warn(`Annulation de ${charge.id} non transmise : ${String(error)}`);
    }
  }
}
