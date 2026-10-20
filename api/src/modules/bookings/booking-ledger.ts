import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { PaymentLine, PaymentLineKind } from './domain/booking-price';
import {
  BookingPayment,
  BookingPaymentKind,
  BookingPaymentStatus,
} from './entities/booking-payment.entity';
import { Booking } from './entities/booking.entity';
import { isUniqueViolation } from '../vehicles/vehicles.errors';
import { paymentProviderUnavailable } from './bookings.errors';
import { DomainError } from '../../common/errors/domain-error';
import { BookingPayments, PayerInput } from './ports/booking-payments.port';

export interface ChargeCommand {
  booking: Booking;
  amount: number;
  lines: PaymentLine[];
  purpose: 'BOOKING' | 'CHANGE';
  changeId?: string | null;
  expiresAt: Date;
  payer: PayerInput;
}

export interface RefundCommand {
  booking: Booking;
  lines: PaymentLine[];
  purpose: string;
  changeId?: string | null;
}

export interface MoneySummary {
  paidAmount: number;
  refundedAmount: number;
  refundPendingAmount: number;
}

const total = (lines: PaymentLine[]) => lines.reduce((sum, line) => sum + line.amount, 0);

/**
 * Intentions de paiement de la réservation et appels au port MFC-06. Les lignes sont enregistrées
 * avant l'appel : MFC-06 retrouve chaque demande par son identifiant (idempotence, RG-PAY-02).
 */
@Injectable()
export class BookingLedger {
  private readonly logger = new Logger('BookingLedger');

  constructor(
    @InjectRepository(BookingPayment) private readonly payments: Repository<BookingPayment>,
    private readonly port: BookingPayments,
    private readonly clock: Clock,
  ) {}

  pendingCharge(bookingId: string, manager?: EntityManager): Promise<BookingPayment | null> {
    return (manager ?? this.payments.manager).findOneBy(BookingPayment, {
      bookingId,
      kind: BookingPaymentKind.Charge,
      status: BookingPaymentStatus.Pending,
    });
  }

  async getPayment(id: string, manager?: EntityManager): Promise<BookingPayment | null> {
    return (manager ?? this.payments.manager).findOneBy(BookingPayment, { id });
  }

  async lockPayment(manager: EntityManager, id: string): Promise<BookingPayment | null> {
    return manager
      .getRepository(BookingPayment)
      .createQueryBuilder('payment')
      .setLock('pessimistic_write')
      .where('payment.id = :id', { id })
      .getOne();
  }

  /** Demande d'encaissement, réutilisée tant qu'elle est en attente (double clic, reprise réseau). */
  async charge(command: ChargeCommand): Promise<BookingPayment> {
    const existing = await this.pendingCharge(command.booking.id);
    if (existing) return existing;
    const payer = await this.port.resolvePayer(command.booking.renterId, command.payer);
    let payment: BookingPayment;
    try {
      payment = await this.payments.save(
        this.payments.create({
          bookingId: command.booking.id,
          changeId: command.changeId ?? null,
          kind: BookingPaymentKind.Charge,
          status: BookingPaymentStatus.Pending,
          amount: command.amount,
          lines: command.lines,
          purpose: command.purpose,
        }),
      );
    } catch (error) {
      const concurrent = isUniqueViolation(error, 'uq_booking_payments_pending_charge')
        ? await this.pendingCharge(command.booking.id)
        : null;
      if (concurrent) return concurrent;
      throw error;
    }
    try {
      const { providerReference } = await this.port.requestPayment({
        paymentId: payment.id,
        bookingId: command.booking.id,
        bookingReference: command.booking.reference,
        payerId: command.booking.renterId,
        currency: 'XOF',
        amount: command.amount,
        lines: command.lines,
        purpose: command.purpose,
        payer,
        expiresAt: command.expiresAt,
      });
      await this.payments.update({ id: payment.id }, { providerReference });
      return { ...payment, providerReference };
    } catch (error) {
      const refused = error instanceof DomainError;
      this.logger.error(`Demande de paiement ${payment.id} refusée : ${String(error)}`);
      await this.payments.update(
        { id: payment.id, status: BookingPaymentStatus.Pending },
        {
          status: BookingPaymentStatus.Failed,
          failureReason: refused ? error.code : 'PROVIDER_UNAVAILABLE',
          settledAt: this.clock.now(),
        },
      );
      throw refused ? error : paymentProviderUnavailable();
    }
  }

  /** Demandes devenues sans objet : la réservation ou la modification a expiré ou est annulée. */
  async cancelPending(bookingId: string, changeId?: string): Promise<void> {
    const pending = await this.payments.findBy({
      bookingId,
      kind: BookingPaymentKind.Charge,
      status: BookingPaymentStatus.Pending,
      ...(changeId && { changeId }),
    });
    for (const payment of pending) {
      const claimed = await this.payments.update(
        { id: payment.id, status: BookingPaymentStatus.Pending },
        { status: BookingPaymentStatus.Cancelled, settledAt: this.clock.now() },
      );
      if (claimed.affected === 1) await this.port.cancelPayment(payment.id);
    }
  }

  /** Enregistre le remboursement dans la transaction ; l'appel au port suit la validation. */
  async recordRefund(
    manager: EntityManager,
    command: RefundCommand,
  ): Promise<BookingPayment | null> {
    const lines = command.lines.filter((line) => line.amount > 0);
    if (!lines.length) return null;
    return manager.save(
      manager.create(BookingPayment, {
        bookingId: command.booking.id,
        changeId: command.changeId ?? null,
        kind: BookingPaymentKind.Refund,
        status: BookingPaymentStatus.Pending,
        amount: total(lines),
        lines,
        purpose: command.purpose,
      }),
    );
  }

  async sendRefund(booking: Booking, refund: BookingPayment, reason: string): Promise<void> {
    await this.port.requestRefund({
      refundId: refund.id,
      bookingId: booking.id,
      bookingReference: booking.reference,
      payeeId: booking.renterId,
      currency: 'XOF',
      amount: refund.amount,
      lines: refund.lines,
      reason,
    });
  }

  async recordDepositSettlement(
    manager: EntityManager,
    booking: Booking,
    retainedAmount: number,
    purpose: string,
  ): Promise<BookingPayment> {
    return manager.save(
      manager.create(BookingPayment, {
        bookingId: booking.id,
        kind: BookingPaymentKind.DepositSettlement,
        status: BookingPaymentStatus.Pending,
        amount: booking.depositAmount - retainedAmount,
        lines: [{ kind: PaymentLineKind.Deposit, amount: booking.depositAmount - retainedAmount }],
        purpose,
      }),
    );
  }

  async sendDepositSettlement(
    booking: Booking,
    settlement: BookingPayment,
    retainedAmount: number,
    reason: string,
  ): Promise<void> {
    await this.port.settleDeposit({
      settlementId: settlement.id,
      bookingId: booking.id,
      bookingReference: booking.reference,
      renterId: booking.renterId,
      ownerId: booking.ownerId,
      currency: 'XOF',
      depositAmount: booking.depositAmount,
      retainedAmount,
      reason,
    });
  }

  listFor(bookingId: string): Promise<BookingPayment[]> {
    return this.payments.find({ where: { bookingId }, order: { createdAt: 'ASC' } });
  }

  async summaries(bookingIds: string[]): Promise<Map<string, MoneySummary>> {
    const rows = bookingIds.length ? await this.payments.findBy({ bookingId: In(bookingIds) }) : [];
    const result = new Map<string, MoneySummary>();
    for (const id of bookingIds) result.set(id, summarize(rows.filter((r) => r.bookingId === id)));
    return result;
  }
}

export function summarize(payments: BookingPayment[]): MoneySummary {
  const sumOf = (kind: BookingPaymentKind, status: BookingPaymentStatus) =>
    payments
      .filter((payment) => payment.kind === kind && payment.status === status)
      .reduce((sum, payment) => sum + payment.amount, 0);
  return {
    paidAmount: sumOf(BookingPaymentKind.Charge, BookingPaymentStatus.Succeeded),
    refundedAmount: sumOf(BookingPaymentKind.Refund, BookingPaymentStatus.Succeeded),
    refundPendingAmount: sumOf(BookingPaymentKind.Refund, BookingPaymentStatus.Pending),
  };
}
