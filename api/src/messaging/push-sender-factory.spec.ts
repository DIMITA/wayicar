import { ConfigService } from '@nestjs/config';
import { FcmGateway, FcmPushSender } from './fcm-push-sender';
import { pushSenderFor } from './push-sender-factory';
import { ConsolePushSender } from './push-sender';

const config = (env: Record<string, string>) => new ConfigService(env);

class StubGateway extends FcmGateway {
  sendEachForMulticast = () => Promise.resolve({ responses: [] });
}

describe('pushSenderFor', () => {
  it('écrit les push dans les journaux par défaut', () => {
    expect(pushSenderFor(config({ PUSH_SENDER: 'console' }))).toBeInstanceOf(ConsolePushSender);
  });

  it('passe par FCM avec le compte de service configuré', () => {
    const files: string[] = [];
    const sender = pushSenderFor(
      config({ PUSH_SENDER: 'fcm', FCM_SERVICE_ACCOUNT_FILE: '/etc/wayicar/firebase.json' }),
      (file) => {
        files.push(file);
        return new StubGateway();
      },
    );

    expect(sender).toBeInstanceOf(FcmPushSender);
    expect(files).toEqual(['/etc/wayicar/firebase.json']);
  });
});
