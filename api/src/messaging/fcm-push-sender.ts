import { Injectable } from '@nestjs/common';
import { DeliveryFailure, FailureKind } from './delivery-failure';
import { PushMessage, PushResult, PushSender } from './push-sender';

export interface FcmMulticastMessage {
  tokens: string[];
  notification: { title: string; body: string };
  data: Record<string, string>;
  android: { priority: 'high' };
  apns: { payload: { aps: { sound: string } } };
}

export interface FcmSendResponse {
  success: boolean;
  messageId?: string;
  error?: { code: string };
}

export interface FcmBatchResponse {
  /** Dans l'ordre des jetons envoyés. */
  responses: FcmSendResponse[];
}

/** Accès à FCM (firebase-admin en production), remplaçable dans les tests. */
export abstract class FcmGateway {
  abstract sendEachForMulticast(message: FcmMulticastMessage): Promise<FcmBatchResponse>;
}

/** Jetons d'une appli désinstallée ou réinstallée : à oublier. */
const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

const QUOTA_CODES = new Set(['messaging/message-rate-exceeded', 'messaging/quota-exceeded']);

/** Push par Firebase Cloud Messaging, Android et iOS (APNs relayé par FCM), D-061. */
@Injectable()
export class FcmPushSender extends PushSender {
  constructor(private readonly gateway: FcmGateway) {
    super();
  }

  async send(message: PushMessage): Promise<PushResult> {
    const { responses } = await this.gateway
      .sendEachForMulticast({
        tokens: message.tokens,
        notification: { title: message.title, body: message.body },
        data: message.data,
        android: { priority: 'high' },
        apns: { payload: { aps: { sound: 'default' } } },
      })
      .catch((error: unknown) => {
        throw new DeliveryFailure('FCM_UNREACHABLE', FailureKind.Transient, String(error));
      });

    const invalidTokens = message.tokens.filter((_, i) =>
      INVALID_TOKEN_CODES.has(responses[i]?.error?.code ?? ''),
    );
    const delivered = responses.find((response) => response.success);
    if (!delivered && invalidTokens.length < message.tokens.length) throw failureOf(responses);
    return { providerMessageId: delivered?.messageId, invalidTokens };
  }
}

function failureOf(responses: FcmSendResponse[]): DeliveryFailure {
  const codes = responses.map((response) => response.error?.code ?? 'unknown');
  if (codes.every((code) => QUOTA_CODES.has(code) || INVALID_TOKEN_CODES.has(code))) {
    return new DeliveryFailure('FCM_QUOTA', FailureKind.Quota, 'Quota FCM dépassé.');
  }
  return new DeliveryFailure('FCM_UNAVAILABLE', FailureKind.Transient, codes.join(', '));
}
