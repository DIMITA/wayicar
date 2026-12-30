import { readFileSync } from 'node:fs';
import { cert, initializeApp } from 'firebase-admin/app';
import { getMessaging, Messaging } from 'firebase-admin/messaging';
import { FcmBatchResponse, FcmGateway, FcmMulticastMessage } from './fcm-push-sender';

/** FCM réel, authentifié par la clé JSON du compte de service (jamais dans le dépôt). */
export class FirebaseAdminGateway extends FcmGateway {
  private readonly messaging: Messaging;

  constructor(serviceAccountFile: string) {
    super();
    const serviceAccount = JSON.parse(readFileSync(serviceAccountFile, 'utf8')) as object;
    this.messaging = getMessaging(
      initializeApp({ credential: cert(serviceAccount) }, 'wayicar-push'),
    );
  }

  sendEachForMulticast(message: FcmMulticastMessage): Promise<FcmBatchResponse> {
    return this.messaging.sendEachForMulticast(message);
  }
}
