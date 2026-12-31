import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { maskPhone } from '../../common/masking/mask';
import { formatXof } from '../../common/money/xof';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { PaymentLineKind } from '../bookings/domain/booking-price';
import {
  BookingPayments,
  DepositSettlementRequest,
  PayerDetails,
  PayerInput,
  PaymentInitiation,
  PaymentRequest,
  RefundRequest,
} from '../bookings/ports/booking-payments.port';
import { ComplianceScreening } from '../compliance/compliance-screening.service';
import { ScreenedOperation } from '../compliance/entities/compliance-alert.entity';
import { User } from '../users/entities/user.entity';
import { isUniqueViolation } from '../vehicles/vehicles.errors';
import { cancelCharge, ChargeStatus, ProviderStatus, submitCharge } from './domain/charge-status';
import { CARD_OPERATOR, methodOf, resolvePayer } from './domain/payer';
import { PaymentRefund, RefundKind } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { applyPaymentRule, paymentDeclined, paymentSessionExpired } from './payments.errors';
import { chargeOperators } from './payment-operators';
import { PaymentJob, PaymentScheduler } from './ports/payment-scheduler';
import { PaymentProvider, ProviderChargeResult } from './providers/payment-provider';
import { RefundAllocator } from './refund-allocator';
import { COMPANY_OPERATOR, COMPANY_PROVIDER, CompanyRail } from './company/company-rail';
import { WALLET_OPERATOR, WALLET_PROVIDER, WalletRail } from './wallet/wallet-rail';

/** Moyens tenus par Wayicar : rien ne passe par le prestataire externe. */
const INTERNAL_PROVIDERS = new Map([
  [WALLET_OPERATOR, WALLET_PROVIDER],
  [COMPANY_OPERATOR, COMPANY_PROVIDER],
]);
/** Seul le Mobile Money se confirme sur le téléphone du payeur. */
const onPhone = (operator: string) =>
  operator !== CARD_OPERATOR && !INTERNAL_PROVIDERS.has(operator);
const OPEN = [ChargeStatus.Initiated, ChargeStatus.Pending];

/**
 * Implémentation du port de la réservation (MFC-05 → MFC-06). Ouvre les sessions de paiement
 * auprès du prestataire et enregistre remboursements et mouvements de caution. Ne confirme jamais
 * rien : seule la vérification auprès du prestataire (ChargeReconciler) le fait (RG-PAY-01).
 */
@Injectable()
export class PaymentGateway extends BookingPayments {
  private readonly logger = new Logger('PaymentGateway');

  constructor(
    @InjectRepository(PaymentTransaction)
    private readonly transactions: Repository<PaymentTransaction>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly provider: PaymentProvider,
    private readonly scheduler: PaymentScheduler,
    private readonly allocator: RefundAllocator,
    private readonly wallet: WalletRail,
    private readonly company: CompanyRail,
    private readonly compliance: ComplianceScreening,
    private readonly notifications: NotificationService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {
    super();
  }

  async resolvePayer(payerId: string, input: PayerInput): Promise<PayerDetails> {
    const user = await this.users.findOneBy({ id: payerId });
    const operator = input.operator.trim().toUpperCase();
    if (INTERNAL_PROVIDERS.has(operator)) return { operator, phone: user?.phone ?? '' };
    return applyPaymentRule(() =>
      resolvePayer(input, user?.phone ?? null, {
        operators: chargeOperators(this.settings),
        countries: this.settings.get('auth.allowedPhoneCountries'),
      }),
    );
  }

  async requestPayment(request: PaymentRequest): Promise<PaymentInitiation> {
    const existing = await this.findCharge(request.paymentId);
    if (existing) return { providerReference: existing.providerReference };
    if (request.expiresAt.getTime() <= this.clock.now().getTime()) throw paymentSessionExpired();
    await this.compliance.screen({
      userId: request.payerId,
      operation: ScreenedOperation.BookingPayment,
      amount: request.amount,
    });
    const transaction = await this.initiate(request);
    if (!transaction) {
      return { providerReference: (await this.findCharge(request.paymentId))!.providerReference };
    }
    const result = await this.open(transaction, request);
    await this.scheduler.schedule({
      job: PaymentJob.VerifyCharge,
      targetId: transaction.id,
      runAt: result.status === ProviderStatus.Pending ? request.expiresAt : this.clock.now(),
    });
    if (onPhone(transaction.operator)) await this.notifyPending(request);
    return { providerReference: result.providerReference };
  }

  async cancelPayment(paymentId: string): Promise<void> {
    const transaction = await this.findCharge(paymentId);
    if (!transaction) return;
    const expired = transaction.expiresAt.getTime() <= this.clock.now().getTime();
    const status = cancelCharge(transaction.status, expired);
    if (status === transaction.status) return;
    const claimed = await this.transactions.update(
      { id: transaction.id, status: In(OPEN) },
      {
        status,
        failureReason: status,
        closedAt: this.clock.now(),
        outcomeDeliveredAt: this.clock.now(),
      },
    );
    if (claimed.affected !== 1 || !transaction.providerReference) return;
    try {
      await this.provider.cancelCharge(transaction.providerReference);
    } catch (error) {
      this.logger.warn(`Annulation de ${transaction.id} non transmise : ${String(error)}`);
    }
  }

  async requestRefund(request: RefundRequest): Promise<void> {
    const refund = await this.allocator.register({
      bookingPaymentId: request.refundId,
      bookingId: request.bookingId,
      payeeId: request.payeeId,
      kind: RefundKind.Refund,
      amount: request.amount,
      lines: request.lines,
      reason: request.reason,
    });
    await this.scheduleRefund(refund);
  }

  async settleDeposit(request: DepositSettlementRequest): Promise<void> {
    const released = request.depositAmount - request.retainedAmount;
    const refund = await this.allocator.register({
      bookingPaymentId: request.settlementId,
      bookingId: request.bookingId,
      payeeId: request.renterId,
      kind: RefundKind.DepositSettlement,
      amount: released,
      lines: [{ kind: PaymentLineKind.Deposit, amount: released }],
      depositAmount: request.depositAmount,
      retainedAmount: request.retainedAmount,
      reason: request.reason,
    });
    await this.scheduleRefund(refund);
  }

  private findCharge(bookingPaymentId: string) {
    return this.transactions.findOneBy({ bookingPaymentId });
  }

  private async initiate(request: PaymentRequest): Promise<PaymentTransaction | null> {
    const internal = INTERNAL_PROVIDERS.get(request.payer.operator);
    try {
      return await this.transactions.save(
        this.transactions.create({
          bookingPaymentId: request.paymentId,
          bookingId: request.bookingId,
          payerId: request.payerId,
          purpose: request.purpose,
          status: ChargeStatus.Initiated,
          amount: request.amount,
          currency: request.currency,
          lines: request.lines,
          operator: request.payer.operator,
          payerPhoneMasked: onPhone(request.payer.operator) ? maskPhone(request.payer.phone) : '',
          provider: internal ?? this.provider.name,
          method: methodOf(request.payer.operator),
          expiresAt: request.expiresAt,
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error, 'uq_payment_transactions_booking_payment')) return null;
      throw error;
    }
  }

  /** Débit immédiat. Référence enregistrée d'abord : un débit n'est jamais orphelin après une panne. */
  private async payInternally(transaction: PaymentTransaction): Promise<ProviderChargeResult> {
    const byCompany = transaction.provider === COMPANY_PROVIDER;
    const providerReference = (byCompany ? this.company : this.wallet).chargeReference(
      transaction.id,
    );
    await this.transactions.update(
      { id: transaction.id, status: ChargeStatus.Initiated },
      { status: submitCharge(ChargeStatus.Initiated, true), providerReference },
    );
    try {
      if (byCompany) await this.company.charge(transaction);
      else await this.wallet.charge({ ...transaction, userId: transaction.payerId });
    } catch (error) {
      await this.close(
        transaction.id,
        providerReference,
        `${transaction.operator}_DECLINED`,
        ChargeStatus.Pending,
      );
      throw error;
    }
    return { providerReference, status: ProviderStatus.Succeeded };
  }

  /** Session plafonnée à l'échéance de la réservation ; un refus immédiat n'est pas réessayé. */
  private async open(
    transaction: PaymentTransaction,
    request: PaymentRequest,
  ): Promise<ProviderChargeResult> {
    if (INTERNAL_PROVIDERS.has(transaction.operator)) return this.payInternally(transaction);
    let result: ProviderChargeResult;
    try {
      result = await this.provider.createCharge({
        transactionId: transaction.id,
        amount: request.amount,
        currency: request.currency,
        payer: request.payer,
        description: `Réservation ${request.bookingReference}`,
        expiresAt: request.expiresAt,
      });
    } catch (error) {
      await this.close(transaction.id, null, 'PROVIDER_UNAVAILABLE');
      throw error;
    }
    if (result.status === ProviderStatus.Failed) {
      await this.close(transaction.id, result.providerReference, 'PROVIDER_DECLINED');
      throw paymentDeclined();
    }
    await this.transactions.update(
      { id: transaction.id, status: ChargeStatus.Initiated },
      {
        status: submitCharge(ChargeStatus.Initiated, true),
        providerReference: result.providerReference,
        checkoutUrl: result.checkoutUrl ?? null,
      },
    );
    return result;
  }

  /** Échec à l'ouverture : la réservation l'apprend par l'erreur, aucun rappel n'est dû. */
  private async close(
    id: string,
    providerReference: string | null,
    reason: string,
    from: ChargeStatus = ChargeStatus.Initiated,
  ) {
    await this.transactions.update(
      { id, status: from },
      {
        status: ChargeStatus.Failed,
        providerReference,
        failureReason: reason,
        closedAt: this.clock.now(),
        outcomeDeliveredAt: this.clock.now(),
      },
    );
  }

  private async notifyPending(request: PaymentRequest): Promise<void> {
    await this.notifications.notify({
      userId: request.payerId,
      template: NotificationTemplate.PaymentPending,
      params: {
        amount: formatXof(request.amount),
        reference: request.bookingReference,
        operator: request.payer.operator,
        phone: maskPhone(request.payer.phone),
      },
    });
  }

  private scheduleRefund(refund: PaymentRefund): Promise<void> {
    return this.scheduler.schedule({
      job: PaymentJob.ExecuteRefund,
      targetId: refund.id,
      runAt: this.clock.now(),
    });
  }
}
