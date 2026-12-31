import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { formatXof } from '../../common/money/xof';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { BookingLedger } from '../bookings/booking-ledger';
import { BookingStore } from '../bookings/booking.store';
import { BookingPaymentEvents } from '../bookings/booking-payment-events.service';
import { PaymentLine, PaymentLineKind } from '../bookings/domain/booking-price';
import {
  BookingPayment,
  BookingPaymentKind,
  BookingPaymentStatus,
} from '../bookings/entities/booking-payment.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { UserRole } from '../users/entities/user.entity';
import { ChargeReconciler, ChargeSync } from './charge-reconciler';
import { cancelCharge, ChargeStatus, isOpenCharge } from './domain/charge-status';
import { bookingFinancials } from './domain/ledger';
import { PaymentRuleError } from './domain/payment-rule-error';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { RefundPart } from './entities/refund-part.entity';
import { RefundRequest, RefundRequestStatus } from './entities/refund-request.entity';
import { PaymentLedger } from './payment-ledger';
import { ExceptionalRefundDto } from './payments.dto';
import {
  bookingNotVisible,
  chargeNotCancellable,
  refundRequestClosed,
  refundRequestNotFound,
  refundRequestSamePerson,
  toPaymentError,
  transactionNotFound,
} from './payments.errors';
import { toChargeView, toRefundView } from './payments.view';
import { PaymentProvider } from './providers/payment-provider';

const sumOf = (requests: { lines: PaymentLine[] }[], ...kinds: PaymentLineKind[]) =>
  requests
    .flatMap((request) => request.lines)
    .filter((line) => kinds.includes(line.kind))
    .reduce((sum, line) => sum + line.amount, 0);

type Viewer = 'RENTER' | 'OWNER' | 'STAFF';

/**
 * Bilan financier d'une réservation (dette MFC-05 : le revenu réel tient compte des
 * remboursements partiels), remboursements exceptionnels et actions du staff sur les paiements.
 */
@Injectable()
export class PaymentAdminService {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(PaymentTransaction)
    private readonly transactions: Repository<PaymentTransaction>,
    @InjectRepository(PaymentRefund) private readonly refunds: Repository<PaymentRefund>,
    @InjectRepository(RefundPart) private readonly parts: Repository<RefundPart>,
    @InjectRepository(RefundRequest) private readonly requests: Repository<RefundRequest>,
    private readonly settings: SettingsService,
    private readonly ledger: PaymentLedger,
    private readonly bookingLedger: BookingLedger,
    private readonly store: BookingStore,
    private readonly events: BookingPaymentEvents,
    private readonly charges: ChargeReconciler,
    private readonly provider: PaymentProvider,
    private readonly notifications: NotificationService,
    private readonly clock: Clock,
  ) {}

  async summary(user: AuthUser, bookingId: string) {
    const booking = await this.bookings.findOneBy({ id: bookingId });
    const viewer = booking ? this.viewerOf(user, booking) : null;
    if (!booking || !viewer) throw bookingNotVisible();
    const financials = bookingFinancials(await this.ledger.forBooking(bookingId));
    const sensitive = viewer !== 'OWNER';
    const refunds = sensitive
      ? await this.refunds.find({ where: { bookingId }, order: { createdAt: 'ASC' } })
      : [];
    const parts = refunds.length
      ? await this.parts.findBy({ refundId: In(refunds.map((refund) => refund.id)) })
      : [];
    return {
      bookingId,
      reference: booking.reference,
      currency: 'XOF' as const,
      collected: financials.collected,
      refunded: financials.refunded,
      deposit: financials.deposit,
      ...(viewer !== 'RENTER' && { platform: financials.platform, owner: financials.owner }),
      // Le propriétaire ne voit pas les données de paiement du locataire (02_Modules §6).
      ...(sensitive && {
        charges: (
          await this.transactions.find({ where: { bookingId }, order: { createdAt: 'ASC' } })
        ).map(toChargeView),
        refunds: refunds.map((refund) =>
          toRefundView(
            refund,
            parts.filter((part) => part.refundId === refund.id),
          ),
        ),
      }),
    };
  }

  /**
   * Remboursement exceptionnel (MFC-06D §4, WF-32) : enregistré comme demande. Sous le seuil
   * configuré il part aussitôt ; au-delà, il attend un autre membre du staff. Le seuil s'applique
   * au cumul de la réservation : fractionner une demande ne l'évite pas.
   */
  async requestRefund(actorId: string, bookingId: string, dto: ExceptionalRefundDto) {
    const booking = await this.store.getById(bookingId);
    const serviceFeeAmount = dto.serviceFeeAmount ?? 0;
    const amount = dto.rentalAmount + serviceFeeAmount;
    const { request, immediate } = await this.store.manager.transaction(async (manager) => {
      await this.lockRefunds(manager, bookingId);
      await this.assertRefundable(manager, booking, dto.rentalAmount, serviceFeeAmount);
      const approved = await manager.findBy(RefundRequest, {
        bookingId,
        status: RefundRequestStatus.Approved,
      });
      const cumulated = approved.reduce((sum, r) => sum + r.rentalAmount + r.serviceFeeAmount, 0);
      return {
        immediate: cumulated + amount <= this.settings.get('payments.refundApprovalThreshold'),
        request: await manager.save(
          manager.create(RefundRequest, {
            bookingId,
            status: RefundRequestStatus.Pending,
            rentalAmount: dto.rentalAmount,
            serviceFeeAmount,
            reason: dto.reason,
            comment: dto.comment ?? null,
            requestedBy: actorId,
          }),
        ),
      };
    });
    if (!immediate) return { request, refund: null };
    return this.execute(request, actorId, null);
  }

  async approveRefund(actorId: string, requestId: string, comment?: string) {
    const request = await this.pendingRequest(requestId);
    if (request.requestedBy === actorId) throw refundRequestSamePerson();
    return this.execute(request, actorId, comment ?? null);
  }

  /** Le demandeur peut aussi retirer sa propre demande. */
  async rejectRefund(actorId: string, requestId: string, comment?: string) {
    await this.pendingRequest(requestId);
    await this.close(this.store.manager, requestId, {
      status: RefundRequestStatus.Rejected,
      decidedBy: actorId,
      decisionComment: comment ?? null,
    });
    return this.requests.findOneByOrFail({ id: requestId });
  }

  async refundRequests(status: RefundRequestStatus | undefined, page: number, pageSize: number) {
    const [items, total] = await this.requests.findAndCount({
      where: { status: status ?? RefundRequestStatus.Pending },
      order: { createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  /**
   * Passe par la réservation pour rester cohérent avec son historique. Contrôle et enregistrement
   * sous verrou : deux demandes simultanées ne peuvent pas dépasser la location et les frais
   * encaissés (la caution reste au séquestre).
   */
  private async execute(request: RefundRequest, approverId: string, comment: string | null) {
    const booking = await this.store.getById(request.bookingId);
    const { rentalAmount: rental, serviceFeeAmount: fee, reason } = request;
    const payment = await this.store.manager.transaction(async (manager) => {
      await this.lockRefunds(manager, booking.id);
      await this.close(manager, request.id, {
        status: RefundRequestStatus.Approved,
        decidedBy: approverId,
        decisionComment: comment,
      });
      await this.assertRefundable(manager, booking, rental, fee);
      const recorded = await this.bookingLedger.recordRefund(manager, {
        booking,
        lines: [
          { kind: PaymentLineKind.Rental, amount: rental },
          { kind: PaymentLineKind.ServiceFee, amount: fee },
        ],
        purpose: 'EXCEPTIONAL',
      });
      await this.store.record(
        booking.id,
        {
          type: 'EXCEPTIONAL_REFUND',
          actorId: request.requestedBy,
          details: { amount: rental + fee, reason, comment: request.comment, approverId },
        },
        manager,
      );
      return recorded!;
    });
    await this.bookingLedger.sendRefund(booking, payment, `EXCEPTIONAL_${reason}`);
    await this.notifications.notify({
      userId: booking.renterId,
      template: NotificationTemplate.BookingRefundInitiated,
      params: { amount: formatXof(rental + fee), reference: booking.reference },
    });
    const refund = await this.refunds.findOneByOrFail({ bookingPaymentId: payment.id });
    return {
      request: await this.requests.findOneByOrFail({ id: request.id }),
      refund: toRefundView(refund, await this.parts.findBy({ refundId: refund.id })),
    };
  }

  private lockRefunds(manager: EntityManager, bookingId: string) {
    return manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`refund:${bookingId}`]);
  }

  private async pendingRequest(id: string): Promise<RefundRequest> {
    const request = await this.requests.findOneBy({ id });
    if (!request) throw refundRequestNotFound();
    if (request.status !== RefundRequestStatus.Pending) throw refundRequestClosed();
    return request;
  }

  private async close(manager: EntityManager, id: string, decision: Partial<RefundRequest>) {
    const closed = await manager.update(
      RefundRequest,
      { id, status: RefundRequestStatus.Pending },
      { ...decision, decidedAt: this.clock.now() },
    );
    if (closed.affected !== 1) throw refundRequestClosed();
  }

  /** Annulation d'une session en attente (MFC-06A §9) : le locataire peut payer à nouveau. */
  async cancelCharge(transactionId: string) {
    const charge = await this.transactions.findOneBy({ id: transactionId });
    if (!charge) throw transactionNotFound();
    if (!isOpenCharge(charge.status)) throw chargeNotCancellable();
    const status = cancelCharge(charge.status, charge.expiresAt <= this.clock.now());
    const claimed = await this.transactions.update(
      { id: charge.id, status: In([ChargeStatus.Initiated, ChargeStatus.Pending]) },
      {
        status,
        failureReason: 'CANCELLED_BY_ADMIN',
        closedAt: this.clock.now(),
        outcomeDeliveredAt: this.clock.now(),
      },
    );
    if (claimed.affected !== 1) throw chargeNotCancellable();
    if (charge.providerReference) {
      // Au mieux : un encaissement tardif reste détecté et remboursé.
      await this.provider.cancelCharge(charge.providerReference).catch(() => undefined);
    }
    await this.events.markFailed(charge.bookingPaymentId, 'CANCELLED_BY_ADMIN');
    return toChargeView((await this.transactions.findOneBy({ id: charge.id }))!);
  }

  verifyCharge(transactionId: string): Promise<ChargeSync> {
    return this.charges.sync(transactionId);
  }

  /** Encaissé net du journal, moins les remboursements demandés par la réservation et en cours. */
  private async assertRefundable(
    manager: EntityManager,
    booking: Booking,
    rental: number,
    fee: number,
  ) {
    if (rental + fee <= 0) {
      throw toPaymentError(new PaymentRuleError('REFUND_AMOUNT_INVALID', { amount: 0 }));
    }
    const financials = bookingFinancials(await this.ledger.forBooking(booking.id, manager));
    const pending = await manager.findBy(BookingPayment, {
      bookingId: booking.id,
      kind: BookingPaymentKind.Refund,
      status: BookingPaymentStatus.Pending,
    });
    const availableRental =
      financials.collected.rental -
      financials.refunded.rental -
      sumOf(pending, PaymentLineKind.Rental, PaymentLineKind.Options);
    const availableFee =
      financials.collected.serviceFee -
      financials.refunded.serviceFee -
      sumOf(pending, PaymentLineKind.ServiceFee);
    if (rental > availableRental || fee > availableFee) {
      const available = { rental: Math.max(0, availableRental), fee: Math.max(0, availableFee) };
      throw toPaymentError(
        new PaymentRuleError('REFUND_EXCEEDS_COLLECTED', {
          amount: rental + fee,
          available: available.rental + available.fee,
          availableRental: available.rental,
          availableServiceFee: available.fee,
        }),
      );
    }
  }

  private viewerOf(user: AuthUser, booking: Booking): Viewer | null {
    if (user.roles.includes(UserRole.Admin) || user.roles.includes(UserRole.Support)) {
      return 'STAFF';
    }
    if (booking.renterId === user.id) return 'RENTER';
    if (booking.ownerId === user.id) return 'OWNER';
    return null;
  }
}
