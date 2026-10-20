import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { ProviderStatus } from './domain/charge-status';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { PaymentWebhooksService, WebhookReceipt } from './payment-webhooks.service';
import {
  refundNotFound,
  simulationDisabled,
  simulationNotReady,
  transactionNotFound,
} from './payments.errors';
import { PayoutsService } from './payouts.service';
import { FakePaymentProvider } from './providers/fake-payment-provider';
import { PaymentProvider, ProviderOperation } from './providers/payment-provider';
import { RefundProcessor } from './refund-processor';

const SYSTEM = { ip: null, userAgent: null };

/**
 * Développement et tests (PAYMENTS_PROVIDER=fake, jamais en production) : fixe le statut chez le
 * prestataire simulé puis émet un webhook signé, traité exactement comme un vrai (vérification
 * auprès du prestataire comprise). Remplace la confirmation manuelle de MFC-05.
 */
@Injectable()
export class PaymentSimulator {
  constructor(
    @InjectRepository(PaymentTransaction)
    private readonly transactions: Repository<PaymentTransaction>,
    @InjectRepository(PaymentRefund) private readonly refunds: Repository<PaymentRefund>,
    private readonly provider: PaymentProvider,
    private readonly webhooks: PaymentWebhooksService,
    private readonly processor: RefundProcessor,
    private readonly payouts: PayoutsService,
    private readonly securityEvents: SecurityEventsService,
    private readonly config: ConfigService,
  ) {}

  async assertEnabled(
    actor: AuthUser,
    client: ClientContext,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    if (!this.fake() || this.config.get<string>('NODE_ENV') === 'production') {
      throw simulationDisabled();
    }
    await this.securityEvents.record({
      type: SecurityEventType.PaymentSimulated,
      userId: null,
      actorId: actor.id,
      client,
      metadata,
    });
  }

  async charge(
    bookingPaymentId: string,
    status: ProviderStatus,
    override: { amount?: number; failureReason?: string } = {},
  ): Promise<WebhookReceipt> {
    const charge = await this.transactions.findOneBy({ bookingPaymentId });
    if (!charge) throw transactionNotFound();
    if (!charge.providerReference) throw simulationNotReady();
    this.fake()!.settle(charge.providerReference, status, override);
    return this.notify(ProviderOperation.Charge, charge.providerReference);
  }

  /** Remboursement ou caution : soumission des parts si besoin, puis succès chez le prestataire. */
  async settlement(bookingPaymentId: string): Promise<void> {
    const refund = await this.refunds.findOneBy({ bookingPaymentId });
    if (!refund) throw refundNotFound();
    await this.processor.execute(refund.id);
    for (const part of await this.processor.submittedParts(refund.id)) {
      this.fake()!.settle(part.providerReference!, ProviderStatus.Succeeded);
      await this.notify(ProviderOperation.Refund, part.providerReference!);
    }
  }

  async payout(payoutId: string, status: ProviderStatus, failureReason?: string): Promise<void> {
    const payout = await this.payouts.get(payoutId);
    if (!payout.providerReference) throw simulationNotReady();
    this.fake()!.settle(payout.providerReference, status, { failureReason });
    await this.notify(ProviderOperation.Payout, payout.providerReference);
  }

  private notify(operation: ProviderOperation, reference: string): Promise<WebhookReceipt> {
    const { rawBody, headers } = this.fake()!.signedWebhook(
      `sim-${randomUUID()}`,
      operation,
      reference,
    );
    return this.webhooks.receive(this.provider.name, rawBody, headers, SYSTEM);
  }

  private fake(): FakePaymentProvider | null {
    return this.provider instanceof FakePaymentProvider ? this.provider : null;
  }
}
