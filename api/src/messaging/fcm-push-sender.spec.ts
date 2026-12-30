import { DeliveryFailure, FailureKind } from './delivery-failure';
import {
  FcmBatchResponse,
  FcmGateway,
  FcmMulticastMessage,
  FcmPushSender,
} from './fcm-push-sender';

class RecordingGateway extends FcmGateway {
  sent: FcmMulticastMessage[] = [];
  response: FcmBatchResponse = { responses: [] };
  error?: Error;

  sendEachForMulticast(message: FcmMulticastMessage): Promise<FcmBatchResponse> {
    this.sent.push(message);
    return this.error ? Promise.reject(this.error) : Promise.resolve(this.response);
  }
}

const ok = (messageId: string) => ({ success: true, messageId });
const failed = (code: string) => ({ success: false, error: { code } });

const message = {
  tokens: ['token-a', 'token-b'],
  title: 'Nouvelle demande',
  body: 'Koffi souhaite louer votre Toyota Corolla.',
  data: { notificationId: 'n1', linkType: 'BOOKING', linkId: 'b1' },
};

describe('FcmPushSender', () => {
  let gateway: RecordingGateway;
  let sender: FcmPushSender;

  beforeEach(() => {
    gateway = new RecordingGateway();
    sender = new FcmPushSender(gateway);
  });

  it('envoie titre, texte et lien à chaque appareil, en priorité haute', async () => {
    gateway.response = { responses: [ok('m1'), ok('m2')] };

    await sender.send(message);

    expect(gateway.sent).toEqual([
      {
        tokens: ['token-a', 'token-b'],
        notification: {
          title: 'Nouvelle demande',
          body: 'Koffi souhaite louer votre Toyota Corolla.',
        },
        data: { notificationId: 'n1', linkType: 'BOOKING', linkId: 'b1' },
        android: { priority: 'high' },
        apns: { payload: { aps: { sound: 'default' } } },
      },
    ]);
  });

  it('rend l’identifiant du premier envoi réussi', async () => {
    gateway.response = {
      responses: [failed('messaging/registration-token-not-registered'), ok('m2')],
    };

    const result = await sender.send(message);

    expect(result.providerMessageId).toBe('m2');
  });

  it('signale les jetons désinstallés ou invalides, à oublier', async () => {
    gateway.response = {
      responses: [
        failed('messaging/registration-token-not-registered'),
        failed('messaging/invalid-registration-token'),
      ],
    };

    const result = await sender.send(message);

    expect(result.invalidTokens).toEqual(['token-a', 'token-b']);
  });

  it('relance quand FCM est indisponible pour tous les appareils', async () => {
    gateway.response = {
      responses: [failed('messaging/server-unavailable'), failed('messaging/internal-error')],
    };

    await expect(sender.send(message)).rejects.toMatchObject({ kind: FailureKind.Transient });
  });

  it('relance plus tard quand le quota est dépassé', async () => {
    gateway.response = {
      responses: [failed('messaging/message-rate-exceeded'), failed('messaging/quota-exceeded')],
    };

    await expect(sender.send(message)).rejects.toMatchObject({ kind: FailureKind.Quota });
  });

  it('relance quand l’appel à FCM échoue', async () => {
    gateway.error = new Error('getaddrinfo ENOTFOUND fcm.googleapis.com');

    const failure = await sender.send(message).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(DeliveryFailure);
    expect(failure).toMatchObject({ kind: FailureKind.Transient });
  });
});
