import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import type { PaymentLine } from '../bookings/domain/booking-price';
import { ChargeStatus } from './domain/charge-status';
import { PaymentRuleError } from './domain/payment-rule-error';
import { allocateRefund, RefundPartStatus, RefundStatus } from './domain/refund';
import { PaymentRefund, RefundKind } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { RefundPart } from './entities/refund-part.entity';
import { PaymentProvider } from './providers/payment-provider';

export interface RefundRegistration {
  bookingPaymentId: string;
  bookingId: string;
  payeeId: string;
  kind: RefundKind;
  amount: number;
  lines: PaymentLine[];
  depositAmount?: number;
  retainedAmount?: number;
  reason: string;
}

export const AMOUNT_INCONSISTENT = 'AMOUNT_INCONSISTENT';

/**
 * Enregistre un remboursement et l'impute sur les encaissements de la réservation, sous verrou :
 * deux remboursements simultanés ne peuvent pas dépasser l'encaissé (MFC-06D §8 « double
 * remboursement »). Une seule ligne par demande de la réservation (idempotence).
 */
@Injectable()
export class RefundAllocator {
  private readonly logger = new Logger('RefundAllocator');

  constructor(
    @InjectRepository(PaymentRefund) private readonly refunds: Repository<PaymentRefund>,
    private readonly provider: PaymentProvider,
  ) {}

  register(command: RefundRegistration): Promise<PaymentRefund> {
    return this.refunds.manager.transaction(async (manager) => {
      const inserted = await manager
        .createQueryBuilder()
        .insert()
        .into(PaymentRefund)
        .values({
          bookingPaymentId: command.bookingPaymentId,
          bookingId: command.bookingId,
          payeeId: command.payeeId,
          kind: command.kind,
          status: RefundStatus.Requested,
          amount: command.amount,
          lines: command.lines,
          depositAmount: command.depositAmount ?? 0,
          retainedAmount: command.retainedAmount ?? 0,
          reason: command.reason.slice(0, 40),
        })
        .orIgnore()
        .returning('id')
        .execute();
      const id = (inserted.raw as { id: string }[])[0]?.id;
      if (!id) {
        return manager.findOneByOrFail(PaymentRefund, {
          bookingPaymentId: command.bookingPaymentId,
        });
      }
      const refund = await manager.findOneByOrFail(PaymentRefund, { id });
      await this.allocate(manager, refund, refund.amount);
      return manager.findOneByOrFail(PaymentRefund, { id });
    });
  }

  /** Relance d'un remboursement en échec : seul le reste non remboursé est réimputé. */
  async reallocate(manager: EntityManager, refund: PaymentRefund): Promise<void> {
    const succeeded = await manager.findBy(RefundPart, {
      refundId: refund.id,
      status: RefundPartStatus.Succeeded,
    });
    const remaining = refund.amount - succeeded.reduce((sum, part) => sum + part.amount, 0);
    await manager.update(
      PaymentRefund,
      { id: refund.id },
      { status: RefundStatus.Requested, failureReason: null },
    );
    await this.allocate(manager, refund, remaining);
  }

  private async allocate(manager: EntityManager, refund: PaymentRefund, amount: number) {
    const charges = await manager
      .getRepository(PaymentTransaction)
      .createQueryBuilder('charge')
      .setLock('pessimistic_write')
      .where('charge.bookingId = :bookingId', { bookingId: refund.bookingId })
      .andWhere('charge.status IN (:...statuses)', {
        statuses: [ChargeStatus.Succeeded, ChargeStatus.PartiallyRefunded],
      })
      .orderBy('charge.succeededAt', 'ASC')
      .getMany();
    const reserved = charges.length
      ? await manager.findBy(RefundPart, {
          transactionId: In(charges.map((charge) => charge.id)),
          status: In([RefundPartStatus.Requested, RefundPartStatus.Submitted]),
        })
      : [];
    const reservedOf = (chargeId: string) =>
      reserved
        .filter((part) => part.transactionId === chargeId)
        .reduce((sum, part) => sum + part.amount, 0);
    try {
      const allocations = allocateRefund(
        amount,
        charges.map((charge) => ({
          id: charge.id,
          amount: charge.amount,
          refundedAmount: charge.refundedAmount,
          reservedAmount: reservedOf(charge.id),
        })),
      );
      if (allocations.length) {
        await manager.insert(
          RefundPart,
          allocations.map((allocation) => ({
            refundId: refund.id,
            transactionId: allocation.chargeId,
            amount: allocation.amount,
            status: RefundPartStatus.Requested,
            provider: this.provider.name,
          })),
        );
      }
    } catch (error) {
      if (!(error instanceof PaymentRuleError)) throw error;
      this.logger.error(`Remboursement ${refund.id} incohérent : ${error.code}`);
      await manager.update(
        PaymentRefund,
        { id: refund.id },
        { status: RefundStatus.Failed, failureReason: AMOUNT_INCONSISTENT },
      );
    }
  }
}
