import { ConfigService } from '@nestjs/config';
import { FcmGateway, FcmPushSender } from './fcm-push-sender';
import { FirebaseAdminGateway } from './firebase-admin-gateway';
import { ConsolePushSender, PushSender } from './push-sender';

/** Transport push choisi par PUSH_SENDER (D-061). La validation d'environnement exige la clé FCM. */
export function pushSenderFor(
  config: ConfigService,
  gatewayFor: (serviceAccountFile: string) => FcmGateway = (file) => new FirebaseAdminGateway(file),
): PushSender {
  const name = config.getOrThrow<string>('PUSH_SENDER');
  if (name === 'console') return new ConsolePushSender();
  if (name === 'fcm') {
    return new FcmPushSender(gatewayFor(config.getOrThrow<string>('FCM_SERVICE_ACCOUNT_FILE')));
  }
  throw new Error(`Transport push inconnu : ${name}`);
}
