import { methodOf } from './domain/payer';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, IsNull, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { BookingPaymentEvents } from '../bookings/booking-payment-events.service';
import { Booking } from '../bookings/entities/booking.entity';
import { applyRefund, ObservedTransaction } from './domain/charge-status';
import {
  depositSettlementPosting,
  netSubtotal,
  ownerProviderFee,
  refundPosting,
} from './domain/ledger';
import { ReceiptType } from './domain/receipt';
import {
  reconcileRefundPart,
  refundOutcome,
  RefundPartStatus,
  RefundStatus,
} from './domain/refund';
import { PaymentRefund, RefundKind } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { RefundPart } from './entities/refund-part.entity';
import { InvoicingService } from './invoicing.service';
import { PaymentAnomalies } from './payment-anomalies';
import { PaymentLedger } from './payment-ledger';
import { PaymentNotifier } from './payment-notifier';
import { refundNotFound, refundNotRetryable } from './payments.errors';
import { PaymentProvider, ProviderOperation } from './providers/payment-provider';
import { ReceiptsService } from './receipts.service';
import { AMOUNT_INCONSISTENT, RefundAllocator } from './refund-allocator';
import { COMPANY_PROVIDER, CompanyRail } from './company/company-rail';
import { PaymentVerifier, WALLET_PROVIDER, WalletRail } from './wallet/wallet-rail';

const OPEN = [RefundStatus.Requested, RefundStatus.InProgress];

/**
 * Exécution des remboursements et mouvements de caution (MFC-06C, MFC-06D) : soumission des parts
 * au prestataire, vérification de chacune, puis clôture (écriture comptable, reçu, rappel de la
 * réservation) quand toutes ont abouti.
 */
@Injectable()
export class RefundProcessor {
  private readonly logger = new Logger('RefundProcessor');

  constructor(
    @InjectRepository(PaymentRefund) private readonly refunds: Repository<PaymentRefund>,
    @InjectRepository(RefundPart) private readonly parts: Repository<RefundPart>,
    @InjectRepository(PaymentTransaction)
    private readonly transactions: Repository<PaymentTransaction>,
    private readonly provider: PaymentProvider,
    private readonly verifier: PaymentVerifier,
    private readonly wallet: WalletRail,
    private readonly company: CompanyRail,
    private readonly allocator: RefundAllocator,
    private readonly ledger: PaymentLedger,
    private readonly receipts: ReceiptsService,
    private readonly invoices: InvoicingService,
    private readonly events: BookingPaymentEvents,
    private readonly anomalies: PaymentAnomalies,
    private readonly notifier: PaymentNotifier,
    private readonly clock: Clock,
  ) {}

  /** Soumet les parts pas encore transmises ; une erreur réseau est reprise au balayage. */
  async execute(refundId: string): Promise<PaymentRefund> {
    const refund = await this.refunds.findOneBy({ id: refundId });
    if (!refund) throw refundNotFound();
    if (!OPEN.includes(refund.status)) return this.refresh(refundId);
    const pending = await this.parts.findBy({ refundId, status: RefundPartStatus.Requested });
    for (const part of pending) await this.submit(refund, part);
    return this.refresh(refundId);
  }

  async syncPart(partId: string): Promise<void> {
    const part = await this.parts.findOneBy({ id: partId });
    if (!part?.providerReference) return;
    let observed: ObservedTransaction;
    try {
      observed = await this.verifier.fetch(ProviderOperation.Refund, part.providerReference);
    } catch (error) {
      this.logger.warn(`Vérification du remboursement ${part.id} impossible : ${String(error)}`);
      return;
    }
    const decision = await this.refunds.manager.transaction(async (manager) => {
      const locked = await manager
        .getRepository(RefundPart)
        .createQueryBuilder('part')
        .setLock('pessimistic_write')
        .where('part.id = :partId', { partId })
        .getOneOrFail();
      const result = reconcileRefundPart(locked.status, observed, {
        amount: locked.amount,
        currency: 'XOF',
      });
      if (result.status === locked.status) return result;
      await manager.update(
        RefundPart,
        { id: partId },
        {
          status: result.status,
          completedAt: this.clock.now(),
          ...(result.effect === 'FAILED' && {
            failureReason: (observed.failureReason ?? 'PROVIDER_DECLINED').slice(0, 100),
          }),
        },
      );
      if (result.effect === 'SUCCEEDED') await this.applyToCharge(manager, locked);
      return result;
    });
    if (decision.effect === 'ANOMALY') {
      await this.anomalies.record({
        operation: ProviderOperation.Refund,
        id: part.id,
        status: part.status,
        observed,
        expectedAmount: part.amount,
      });
    }
    await this.refresh(part.refundId);
  }

  /** Relance par l'administration d'un remboursement en échec (MFC-06D §9). */
  async retry(refundId: string): Promise<PaymentRefund> {
    await this.refunds.manager.transaction(async (manager) => {
      const refund = await this.lock(manager, refundId);
      if (refund.status !== RefundStatus.Failed) throw refundNotRetryable();
      await this.allocator.reallocate(manager, refund);
    });
    return this.execute(refundId);
  }

  async undelivered(): Promise<PaymentRefund[]> {
    return this.refunds.findBy({ status: RefundStatus.Refunded, outcomeDeliveredAt: IsNull() });
  }

  async open(): Promise<PaymentRefund[]> {
    return this.refunds.findBy({ status: In(OPEN) });
  }

  submittedParts(refundId: string): Promise<RefundPart[]> {
    return this.parts.findBy({ refundId, status: RefundPartStatus.Submitted });
  }

  /** Statut d'ensemble d'après les parts ; clôture comptable une seule fois. */
  async refresh(refundId: string): Promise<PaymentRefund> {
    const { refund, completed, failed } = await this.refunds.manager.transaction(
      async (manager) => {
        const locked = await this.lock(manager, refundId);
        const unchanged = { refund: locked, completed: false, failed: false };
        if (!OPEN.includes(locked.status) || locked.failureReason === AMOUNT_INCONSISTENT) {
          return unchanged;
        }
        const parts = await manager.findBy(RefundPart, { refundId });
        const status = refundOutcome(locked.amount, parts);
        if (status === locked.status) return unchanged;
        const changes: Partial<PaymentRefund> = { status };
        if (status === RefundStatus.Refunded) changes.completedAt = this.clock.now();
        if (status === RefundStatus.Failed) changes.failureReason = 'PROVIDER_DECLINED';
        await manager.update(PaymentRefund, { id: refundId }, changes);
        const current = { ...locked, ...changes };
        if (status === RefundStatus.Refunded) await this.recordCompletion(manager, current, parts);
        return {
          refund: current,
          completed: status === RefundStatus.Refunded,
          failed: status === RefundStatus.Failed,
        };
      },
    );
    if (failed) {
      this.logger.error(`Remboursement ${refund.id} en échec : relance manuelle requise`);
      await this.notifier.refundFailed(refund);
    }
    if (completed || (refund.status === RefundStatus.Refunded && !refund.outcomeDeliveredAt)) {
      await this.deliver(refund);
    }
    return (await this.refunds.findOneBy({ id: refundId }))!;
  }

  async deliver(refund: PaymentRefund): Promise<void> {
    const part = await this.parts.findOne({
      where: { refundId: refund.id, status: RefundPartStatus.Succeeded },
      order: { createdAt: 'ASC' },
    });
    await this.events.markSettled(refund.bookingPaymentId, part?.providerReference ?? undefined);
    await this.refunds.update(
      { id: refund.id, outcomeDeliveredAt: IsNull() },
      { outcomeDeliveredAt: this.clock.now() },
    );
  }

  private async submit(refund: PaymentRefund, part: RefundPart): Promise<void> {
    const charge = await this.transactions.findOneByOrFail({ id: part.transactionId });
    if (charge.provider === COMPANY_PROVIDER) return this.creditInternally(refund, part, true);
    if (
      charge.provider === WALLET_PROVIDER ||
      (await this.wallet.isChosenFor(refund.payeeId, 'refundToWallet'))
    ) {
      return this.creditInternally(refund, part);
    }
    try {
      const result = await this.provider.createRefund({
        refundPartId: part.id,
        chargeReference: charge.providerReference!,
        amount: part.amount,
        currency: 'XOF',
      });
      await this.parts.update(
        { id: part.id, status: RefundPartStatus.Requested },
        {
          status: RefundPartStatus.Submitted,
          providerReference: result.providerReference,
          submittedAt: this.clock.now(),
        },
      );
    } catch (error) {
      this.logger.warn(`Remboursement ${part.id} non transmis : ${String(error)}`);
    }
  }

  /** Remboursement sur le wallet ou le compte de l'entreprise : immédiat, vérifié dans la foulée. */
  private async creditInternally(
    refund: PaymentRefund,
    part: RefundPart,
    toCompany = false,
  ): Promise<void> {
    const order = { id: part.id, amount: part.amount, bookingId: refund.bookingId };
    const providerReference = toCompany
      ? await this.company.refund(order)
      : await this.wallet.refund({ ...order, userId: refund.payeeId });
    await this.parts.update(
      { id: part.id, status: RefundPartStatus.Requested },
      {
        status: RefundPartStatus.Submitted,
        provider: toCompany ? COMPANY_PROVIDER : WALLET_PROVIDER,
        providerReference,
        submittedAt: this.clock.now(),
      },
    );
    await this.syncPart(part.id);
  }

  private async applyToCharge(manager: EntityManager, part: RefundPart): Promise<void> {
    const charge = await manager
      .getRepository(PaymentTransaction)
      .createQueryBuilder('charge')
      .setLock('pessimistic_write')
      .where('charge.id = :id', { id: part.transactionId })
      .getOneOrFail();
    await manager.update(PaymentTransaction, { id: charge.id }, applyRefund(charge, part.amount));
  }

  private async recordCompletion(
    manager: EntityManager,
    refund: PaymentRefund,
    parts: RefundPart[],
  ): Promise<void> {
    const booking = await manager.findOneByOrFail(Booking, { id: refund.bookingId });
    const parties = { bookingId: booking.id, ownerId: booking.ownerId, renterId: booking.renterId };
    const deposit = refund.kind === RefundKind.DepositSettlement;
    await this.ledger.post(manager, {
      key: `${refund.kind}:${refund.id}`,
      type: refund.kind,
      bookingId: booking.id,
      sourceId: refund.id,
      lockKey: `ledger:${booking.id}`,
      build: (previous) =>
        deposit
          ? depositSettlementPosting(parties, refund)
          : refundPosting(parties, {
              lines: refund.lines,
              commissionPercent: booking.commissionPercent,
              netSubtotalBefore: netSubtotal(previous),
              ownerProviderFee: ownerProviderFee(previous),
            }),
    });
    if (refund.amount === 0) return;
    await this.receipts.issue(manager, {
      type: ReceiptType.RefundReceipt,
      userId: refund.payeeId,
      bookingId: booking.id,
      sourceId: refund.id,
      amount: refund.amount,
      details: {
        bookingReference: booking.reference,
        lines: refund.lines,
        method: await refundMethod(manager, parts),
        operator: null,
        phoneMasked: null,
        providerReference: parts[0]?.providerReference ?? null,
      },
    });
    if (!deposit) await this.invoices.onRefund(manager, booking, refund);
  }

  private lock(manager: EntityManager, id: string): Promise<PaymentRefund> {
    return manager
      .getRepository(PaymentRefund)
      .createQueryBuilder('refund')
      .setLock('pessimistic_write')
      .where('refund.id = :id', { id })
      .getOneOrFail();
  }
}

/** Moyen du paiement remboursé ; plusieurs moyens : le Mobile Money, moyen habituel. */
async function refundMethod(manager: EntityManager, parts: RefundPart[]): Promise<string> {
  const charges = await manager.findBy(PaymentTransaction, {
    id: In(parts.map((part) => part.transactionId)),
  });
  const methods = new Set(charges.map((charge) => methodOf(charge.operator)));
  return methods.size === 1 ? [...methods][0] : methodOf(null);
}
