// apps/api/src/notifications/sms.service.spec.ts
import { ConfigService } from '@nestjs/config';
const createMock = jest.fn();
jest.mock('twilio', () => () => ({ messages: { create: createMock } }));

import { SmsService } from './sms.service';

beforeEach(() => {
  createMock.mockReset();
});

describe('SmsService', () => {
  it('calls Twilio with SMS from + plain phone (no whatsapp: prefix)', async () => {
    createMock.mockResolvedValueOnce({ sid: 'SM-sms-1' });
    const config = {
      get: (k: string) => ({
        TWILIO_ACCOUNT_SID: 'AC',
        TWILIO_AUTH_TOKEN: 't',
        TWILIO_SMS_FROM: '+1555',
      })[k],
    } as unknown as ConfigService;
    const service = new SmsService(config);
    const sid = await service.send('+22995123456', 'Code: 123456');
    expect(sid).toBe('SM-sms-1');
    expect(createMock).toHaveBeenCalledWith({
      from: '+1555',
      to: '+22995123456',
      body: 'Code: 123456',
    });
  });
});
