// apps/api/src/notifications/fcm.service.spec.ts
import { ConfigService } from '@nestjs/config';
import { FcmService } from './fcm.service';

jest.mock('firebase-admin', () => {
  const sendMock = jest.fn().mockResolvedValue('msg-id-123');
  return {
    initializeApp: jest.fn(),
    credential: { cert: jest.fn(() => 'fake-cred') },
    messaging: jest.fn(() => ({ send: sendMock })),
    apps: [],
    __sendMock: sendMock,
  };
});

describe('FcmService', () => {
  let service: FcmService;

  beforeEach(() => {
    const config = {
      get: (k: string) => k === 'FIREBASE_ADMIN_SDK_JSON' ? JSON.stringify({ type: 'service_account', project_id: 'carpool-1da16' }) : undefined,
    } as unknown as ConfigService;
    service = new FcmService(config);
  });

  it('sends a push and returns the message id', async () => {
    const id = await service.sendToToken('fake-fcm-token', { title: 't', body: 'b' });
    expect(id).toBe('msg-id-123');
  });
});
