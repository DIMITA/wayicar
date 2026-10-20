import { Injectable, Logger } from '@nestjs/common';
import { ObservedTransaction } from './domain/charge-status';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { ProviderOperation } from './providers/payment-provider';

const SYSTEM = { ip: null, userAgent: null };

/**
 * Désaccords avec le prestataire (montant incohérent, statut contradictoire) : aucun état ne
 * change, l'équipe est alertée par le journal de sécurité (MFC-06A §8, MFC-06F « anomalie »).
 */
@Injectable()
export class PaymentAnomalies {
  private readonly logger = new Logger('PaymentAnomalies');

  constructor(private readonly securityEvents: SecurityEventsService) {}

  async record(input: {
    operation: ProviderOperation;
    id: string;
    status: string;
    observed: ObservedTransaction;
    expectedAmount: number;
  }): Promise<void> {
    this.logger.error(
      `Anomalie ${input.operation} ${input.id} : ${input.status} chez nous, ${input.observed.status} ` +
        `(${input.observed.amount} ${input.observed.currency}) chez le prestataire`,
    );
    await this.securityEvents.record({
      type: SecurityEventType.PaymentAnomaly,
      userId: null,
      client: SYSTEM,
      result: 'FAILURE',
      metadata: {
        operation: input.operation,
        id: input.id,
        status: input.status,
        providerStatus: input.observed.status,
        providerAmount: input.observed.amount,
        providerCurrency: input.observed.currency,
        expectedAmount: input.expectedAmount,
      },
    });
  }
}
