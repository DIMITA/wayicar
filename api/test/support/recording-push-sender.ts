import { DeliveryFailure } from '../../src/messaging/delivery-failure';
import { PushMessage, PushResult, PushSender } from '../../src/messaging/push-sender';

export class RecordingPushSender extends PushSender {
  readonly sent: PushMessage[] = [];
  /** Jetons que le fournisseur déclare expirés. */
  readonly expired = new Set<string>();
  failure: DeliveryFailure | Error | null = null;

  send(message: PushMessage): Promise<PushResult> {
    if (this.failure) return Promise.reject(this.failure);
    this.sent.push(message);
    return Promise.resolve({
      providerMessageId: `push-${this.sent.length}`,
      invalidTokens: message.tokens.filter((token) => this.expired.has(token)),
    });
  }

  clear(): void {
    this.sent.length = 0;
    this.expired.clear();
    this.failure = null;
  }
}
