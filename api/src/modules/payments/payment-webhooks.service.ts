import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { DomainError } from '../../common/errors/domain-error';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { ChargeOutcome, ChargeReconciler } from './charge-reconciler';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { Payout } from './entities/payout.entity';
import { RefundPart } from './entities/refund-part.entity';
import { PaymentWebhookEvent } from './entities/webhook-event.entity';
import { unknownProvider } from './payments.errors';
import { PayoutsService } from './payouts.service';
import {
  PaymentProvider,
  ProviderOperation,
  WebhookHeaders,
  WebhookNotice,
} from './providers/payment-provider';
import { RefundProcessor } from './refund-processor';

export interface WebhookReceipt {
  status: 'PROCESSED' | 'DUPLICATE' | 'UNKNOWN_REFERENCE';
  outcome?: ChargeOutcome;
}

/**
 * Notifications du prestataire (RG-PAY-02) : signature vérifiée sur le corps brut, un seul
 * traitement par identifiant d'événement, et l'état n'est lu qu'auprès du prestataire : le
 * contenu du webhook ne sert qu'à désigner l'opération à revérifier.
 */
@Injectable()
export class PaymentWebhooksService {
  private readonly logger = new Logger('PaymentWebhooks');

  constructor(
    @InjectRepository(PaymentWebhookEvent)
    private readonly events: Repository<PaymentWebhookEvent>,
    @InjectRepository(PaymentTransaction)
    private readonly transactions: Repository<PaymentTransaction>,
    @InjectRepository(RefundPart) private readonly parts: Repository<RefundPart>,
    @InjectRepository(Payout) private readonly payouts: Repository<Payout>,
    private readonly provider: PaymentProvider,
    private readonly charges: ChargeReconciler,
    private readonly refunds: RefundProcessor,
    private readonly payoutsService: PayoutsService,
    private readonly securityEvents: SecurityEventsService,
    private readonly clock: Clock,
  ) {}

  async receive(
    providerName: string,
    rawBody: Buffer,
    headers: WebhookHeaders,
    client: ClientContext,
  ): Promise<WebhookReceipt> {
    if (providerName !== this.provider.name) throw unknownProvider();
    let notice: WebhookNotice;
    try {
      notice = this.provider.parseWebhook(rawBody, headers);
    } catch (error) {
      if (error instanceof DomainError) await this.rejected(providerName, client, error.code);
      throw error;
    }
    const inserted = await this.events
      .createQueryBuilder()
      .insert()
      .into(PaymentWebhookEvent)
      .values({
        provider: providerName,
        eventId: notice.eventId,
        operation: notice.operation,
        providerReference: notice.providerReference,
      })
      .orIgnore()
      .returning('id')
      .execute();
    const id = (inserted.raw as { id: string }[])[0]?.id;
    if (!id) {
      const known = await this.events.findOneByOrFail({
        provider: providerName,
        eventId: notice.eventId,
      });
      if (known.processedAt) return { status: 'DUPLICATE' };
      return this.process(known.id, notice);
    }
    return this.process(id, notice);
  }

  private async process(eventId: string, notice: WebhookNotice): Promise<WebhookReceipt> {
    const receipt = await this.route(notice);
    await this.events.update(
      { id: eventId, processedAt: IsNull() },
      { processedAt: this.clock.now(), result: receipt.status },
    );
    return receipt;
  }

  private async route({ operation, providerReference }: WebhookNotice): Promise<WebhookReceipt> {
    const provider = this.provider.name;
    if (operation === ProviderOperation.Charge) {
      const charge = await this.transactions.findOneBy({ provider, providerReference });
      if (!charge) return this.unknown(operation, providerReference);
      const { outcome } = await this.charges.sync(charge.id);
      return { status: 'PROCESSED', outcome };
    }
    if (operation === ProviderOperation.Refund) {
      const part = await this.parts.findOneBy({ provider, providerReference });
      if (!part) return this.unknown(operation, providerReference);
      await this.refunds.syncPart(part.id);
      return { status: 'PROCESSED' };
    }
    const payout = await this.payouts.findOneBy({ provider, providerReference });
    if (!payout) return this.unknown(operation, providerReference);
    await this.payoutsService.sync(payout.id);
    return { status: 'PROCESSED' };
  }

  private unknown(operation: string, reference: string): WebhookReceipt {
    this.logger.warn(`Notification ${operation} pour une référence inconnue : ${reference}`);
    return { status: 'UNKNOWN_REFERENCE' };
  }

  private rejected(provider: string, client: ClientContext, reason: string) {
    return this.securityEvents.record({
      type: SecurityEventType.PaymentWebhookRejected,
      userId: null,
      client,
      result: 'FAILURE',
      metadata: { provider, reason },
    });
  }
}
