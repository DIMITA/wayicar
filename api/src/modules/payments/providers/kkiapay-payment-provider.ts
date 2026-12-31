import { timingSafeEqual } from 'node:crypto';
import { sha256 } from '../../../common/crypto/sha256';
import { ObservedTransaction, ProviderStatus } from '../domain/charge-status';
import { isManualReference, ManualTransferDesk } from './manual-transfer-desk';
import {
  PaymentProvider,
  ProviderCharge,
  ProviderChargeResult,
  ProviderCheckout,
  ProviderOperation,
  ProviderPayout,
  ProviderRefund,
  ProviderResult,
  providerReferenceUnknown,
  providerUnavailable,
  WebhookHeaders,
  WebhookNotice,
  webhookSignatureInvalid,
} from './payment-provider';

const LIVE_URL = 'https://api.kkiapay.me';
const SANDBOX_URL = 'https://api-sandbox.kkiapay.me';
const SECRET_HEADER = 'x-kkiapay-secret';
const REVERT_PREFIX = 'RV-';
const TIMEOUT_MS = 15_000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface KkiapayConfig extends ProviderCheckout {
  privateKey: string;
  secretKey: string;
  webhookSecret: string;
}

interface RemoteTransaction {
  status: string;
  amount: number;
  fees: number;
  chargeId?: string;
  failureReason?: string;
}

/** Statuts documentés par les SDK KKiaPay. Tout autre statut ne permet aucune conclusion. */
const CHARGE_STATUS: Record<string, ProviderStatus> = {
  SUCCESS: ProviderStatus.Succeeded,
  REVERTED: ProviderStatus.Succeeded,
  PENDING: ProviderStatus.Pending,
  FAILED: ProviderStatus.Failed,
  INSUFFICIENT_FUND: ProviderStatus.Failed,
};

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
const uuid = (value: unknown) =>
  typeof value === 'string' && UUID.test(value) ? value : undefined;

/**
 * KKiaPay. L'encaissement s'ouvre dans l'application avec leur SDK ; le serveur vérifie ensuite la
 * transaction. L'API ne sait ni rembourser une partie d'un encaissement, ni payer un tiers : ces
 * opérations passent par la file des virements manuels (ManualTransferDesk).
 */
export class KkiapayPaymentProvider extends PaymentProvider {
  readonly name = 'kkiapay';

  constructor(
    private readonly config: KkiapayConfig,
    private readonly desk: ManualTransferDesk,
    private readonly http: typeof fetch = fetch,
  ) {
    super();
  }

  override checkout(): ProviderCheckout {
    return { publicKey: this.config.publicKey, sandbox: this.config.sandbox };
  }

  createCharge(_charge: ProviderCharge): Promise<ProviderChargeResult> {
    return Promise.resolve({ providerReference: null, status: ProviderStatus.Pending });
  }

  /** Pas d'annulation chez KKiaPay : un encaissement tardif est détecté puis remboursé. */
  cancelCharge(): Promise<void> {
    return Promise.resolve();
  }

  async createRefund(refund: ProviderRefund): Promise<ProviderResult> {
    const charge = await this.transaction(refund.chargeReference);
    const providerReference = `${REVERT_PREFIX}${refund.chargeReference}`;
    const whole = { providerReference, status: ProviderStatus.Pending };
    if (refund.amount === charge.amount) {
      if (charge.status === 'REVERTED') return whole;
      const { status, code } = await this.post('/api/v1/transactions/revert', {
        transactionId: refund.chargeReference,
      });
      if (![status, code].includes('TRANSACTION_NOT_ELIGIBLE')) return whole;
    }
    return this.manual({
      id: refund.refundPartId,
      operation: ProviderOperation.Refund,
      amount: refund.amount,
      chargeReference: refund.chargeReference,
    });
  }

  createPayout(payout: ProviderPayout): Promise<ProviderResult> {
    return this.manual({
      id: payout.payoutId,
      operation: ProviderOperation.Payout,
      amount: payout.amount,
      recipient: payout.recipient,
    });
  }

  async fetch(operation: ProviderOperation, reference: string): Promise<ObservedTransaction> {
    if (isManualReference(reference)) return this.desk.observe(reference);
    const isRefund = operation === ProviderOperation.Refund;
    const { status, amount, fees, chargeId, failureReason } = await this.transaction(
      isRefund ? reference.slice(REVERT_PREFIX.length) : reference,
    );
    if (isRefund) {
      const done = status === 'REVERTED';
      const observed = done ? ProviderStatus.Succeeded : ProviderStatus.Pending;
      return { status: observed, amount, currency: 'XOF' };
    }
    return {
      status: CHARGE_STATUS[status],
      amount,
      currency: 'XOF',
      fees,
      ...(chargeId && { chargeId }),
      ...(failureReason && { failureReason }),
    };
  }

  /** KKiaPay ne signe pas le corps : il renvoie le secret partagé. Le contenu n'est jamais cru. */
  parseWebhook(rawBody: Buffer, headers: WebhookHeaders): WebhookNotice {
    const secret = headers[SECRET_HEADER];
    if (typeof secret !== 'string' || !this.sameSecret(secret)) throw webhookSignatureInvalid();
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
    } catch {
      throw webhookSignatureInvalid();
    }
    const reference = text(body?.transactionId);
    if (!reference || reference.length > 100) throw webhookSignatureInvalid();
    const chargeId = uuid(body.partnerId) ?? uuid(body.stateData);
    return {
      eventId: `${reference}:${text(body.event) ?? 'transaction'}`.slice(0, 100),
      operation: ProviderOperation.Charge,
      providerReference: reference,
      ...(chargeId && { chargeId }),
    };
  }

  private async manual(order: Parameters<ManualTransferDesk['open']>[0]): Promise<ProviderResult> {
    return { providerReference: await this.desk.open(order), status: ProviderStatus.Pending };
  }

  private async transaction(transactionId: string): Promise<RemoteTransaction> {
    const body = await this.post('/api/v1/transactions/status', { transactionId });
    const status = String(body.status);
    const amount = Number(body.amount);
    if (!(status in CHARGE_STATUS) || !Number.isInteger(amount)) throw providerReferenceUnknown();
    const fees = Math.round(Number(body.fees ?? 0));
    return {
      status,
      amount,
      fees: Number.isFinite(fees) && fees > 0 ? Math.min(fees, amount) : 0,
      chargeId: uuid(body.partnerId) ?? uuid(body.state),
      failureReason: text(body.failureCode) ?? text(body.failureMessage),
    };
  }

  private async post(path: string, body: unknown): Promise<Record<string, unknown>> {
    const { publicKey, privateKey, secretKey, sandbox } = this.config;
    try {
      const response = await this.http(`${sandbox ? SANDBOX_URL : LIVE_URL}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': publicKey,
          'x-private-key': privateKey,
          'x-secret-key': secretKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const parsed = JSON.parse(await response.text()) as unknown;
      // Un refus métier arrive en 4xx avec un statut lisible ; une panne n'en a pas.
      if (response.status >= 500 || typeof parsed !== 'object' || !parsed) throw new Error();
      return parsed as Record<string, unknown>;
    } catch {
      throw providerUnavailable();
    }
  }

  private sameSecret(received: string): boolean {
    return timingSafeEqual(sha256(received), sha256(this.config.webhookSecret));
  }
}
