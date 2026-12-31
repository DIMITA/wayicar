import { Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ObservedTransaction, ProviderStatus } from '../domain/charge-status';
import {
  PaymentProvider,
  ProviderCharge,
  ProviderOperation,
  ProviderPayout,
  ProviderRefund,
  ProviderResult,
  providerReferenceUnknown,
  WebhookHeaders,
  WebhookNotice,
  webhookSignatureInvalid,
} from './payment-provider';

const SIGNATURE_HEADER = 'x-fake-signature';
const PREFIX: Record<ProviderOperation, string> = {
  [ProviderOperation.Charge]: 'FAKE-CH',
  [ProviderOperation.Refund]: 'FAKE-RF',
  [ProviderOperation.Payout]: 'FAKE-PO',
};

interface FakeOperation extends ObservedTransaction {
  operation: ProviderOperation;
}

/**
 * Prestataire simulé (PAYMENTS_PROVIDER=fake, interdit en production) : n'encaisse rien. L'état
 * côté « prestataire » vit en mémoire ; l'administration le fixe (routes simulate-*) puis émet un
 * webhook signé, traité comme un vrai. Un redémarrage oublie les opérations en cours.
 */
export class FakePaymentProvider extends PaymentProvider {
  readonly name = 'fake';
  private readonly logger = new Logger('FakePaymentProvider');
  private readonly operations = new Map<string, FakeOperation>();

  constructor(private readonly webhookSecret: string) {
    super();
  }

  createCharge(charge: ProviderCharge): Promise<ProviderResult> {
    this.logger.log(`Encaissement simulé ${charge.transactionId} : ${charge.amount} XOF`);
    return this.open(ProviderOperation.Charge, charge.transactionId, charge.amount);
  }

  cancelCharge(providerReference: string): Promise<void> {
    const operation = this.operations.get(providerReference);
    if (operation?.status === ProviderStatus.Pending) operation.status = ProviderStatus.Failed;
    return Promise.resolve();
  }

  createRefund(refund: ProviderRefund): Promise<ProviderResult> {
    return this.open(ProviderOperation.Refund, refund.refundPartId, refund.amount);
  }

  createPayout(payout: ProviderPayout): Promise<ProviderResult> {
    return this.open(ProviderOperation.Payout, payout.payoutId, payout.amount);
  }

  fetch(operation: ProviderOperation, providerReference: string): Promise<ObservedTransaction> {
    const found = this.operations.get(providerReference);
    if (!found || found.operation !== operation) return Promise.reject(providerReferenceUnknown());
    const { status, amount, currency, failureReason, fees } = found;
    return Promise.resolve({
      status,
      amount,
      currency,
      ...(failureReason && { failureReason }),
      ...(fees && { fees }),
    });
  }

  parseWebhook(rawBody: Buffer, headers: WebhookHeaders): WebhookNotice {
    const signature = headers[SIGNATURE_HEADER];
    if (typeof signature !== 'string' || !this.matches(rawBody, signature)) {
      throw webhookSignatureInvalid();
    }
    try {
      const body = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
      const operation = body.operation as ProviderOperation;
      if (
        typeof body.id !== 'string' ||
        typeof body.reference !== 'string' ||
        !Object.values(ProviderOperation).includes(operation)
      ) {
        throw new Error('notification incomplète');
      }
      return { eventId: body.id, operation, providerReference: body.reference };
    } catch {
      throw webhookSignatureInvalid();
    }
  }

  /** Simulation : statut et montant que le « prestataire » renverra à la vérification. */
  settle(
    providerReference: string,
    status: ProviderStatus,
    override: { amount?: number; failureReason?: string; fees?: number } = {},
  ) {
    const found = this.operations.get(providerReference);
    if (!found) throw providerReferenceUnknown();
    found.status = status;
    if (override.amount !== undefined) found.amount = override.amount;
    if (override.fees !== undefined) found.fees = override.fees;
    if (override.failureReason !== undefined) found.failureReason = override.failureReason;
  }

  /** Simulation : notification telle que le « prestataire » l'enverrait. Le statut y est indicatif. */
  signedWebhook(eventId: string, operation: ProviderOperation, providerReference: string) {
    const status = this.operations.get(providerReference)?.status ?? null;
    const rawBody = Buffer.from(
      JSON.stringify({ id: eventId, operation, reference: providerReference, status }),
    );
    return { rawBody, headers: { [SIGNATURE_HEADER]: this.sign(rawBody) } };
  }

  sign(rawBody: Buffer): string {
    return createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
  }

  private matches(rawBody: Buffer, signature: string): boolean {
    const expected = Buffer.from(this.sign(rawBody), 'hex');
    const received = Buffer.from(signature, 'hex');
    return received.length === expected.length && timingSafeEqual(received, expected);
  }

  private open(operation: ProviderOperation, id: string, amount: number) {
    const providerReference = `${PREFIX[operation]}-${id}`;
    if (!this.operations.has(providerReference)) {
      this.operations.set(providerReference, {
        operation,
        status: ProviderStatus.Pending,
        amount,
        currency: 'XOF',
      });
    }
    return Promise.resolve({
      providerReference,
      status: ProviderStatus.Pending,
      checkoutUrl: null,
    });
  }
}
