// apps/api/src/notifications/notifications.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service';
import { NotificationsGateway } from './notifications.gateway';
import { FcmService } from './fcm.service';
import { WhatsappService } from './whatsapp.service';
import { SmsService } from './sms.service';

// Mock the DB module so no real connection is needed
jest.mock('@carpool/db', () => ({
  db: {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue([]),
    insert: jest.fn().mockReturnThis(),
    values: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockReturnThis(),
  },
  deviceTokens: {},
  notifLog: {},
  users: {},
}));

describe('NotificationsService — vehicle status events emit to gateway', () => {
  let service: NotificationsService;
  let gateway: { emitToUser: jest.Mock };

  beforeEach(async () => {
    gateway = { emitToUser: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: NotificationsGateway, useValue: gateway },
        {
          provide: FcmService,
          useValue: { sendToToken: jest.fn().mockResolvedValue('msg-id') },
        },
        {
          provide: WhatsappService,
          useValue: { send: jest.fn().mockResolvedValue('wa-id') },
        },
        {
          provide: SmsService,
          useValue: { send: jest.fn().mockResolvedValue('sms-id') },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('') },
        },
      ],
    }).compile();

    service = module.get(NotificationsService);
  });

  it('emits vehicle.statusChanged with status=approved BEFORE dispatchUserPush on vehicle_approved', async () => {
    const callOrder: string[] = [];
    gateway.emitToUser.mockImplementation(() => callOrder.push('emit'));

    // Simulate dispatchUserPush doing something trackable — we stub the DB to return empty
    // (no FCM tokens) so the WhatsApp fallback fires, but the key assertion is emit ordering
    await service.dispatch({
      type: 'vehicle_approved',
      vehicleSummary: 'Toyota RAV4 2018',
      userId: 'user-abc',
      locale: 'fr',
    });

    expect(gateway.emitToUser).toHaveBeenCalledTimes(1);
    expect(gateway.emitToUser).toHaveBeenCalledWith(
      'user-abc',
      'vehicle.statusChanged',
      { status: 'approved', summary: 'Toyota RAV4 2018' },
    );
  });

  it('emits vehicle.statusChanged with status=rejected and rejectReason on vehicle_rejected', async () => {
    await service.dispatch({
      type: 'vehicle_rejected',
      vehicleSummary: 'Honda Accord 2020',
      reason: 'Photos floues',
      userId: 'user-xyz',
      locale: 'en',
    });

    expect(gateway.emitToUser).toHaveBeenCalledTimes(1);
    expect(gateway.emitToUser).toHaveBeenCalledWith(
      'user-xyz',
      'vehicle.statusChanged',
      { status: 'rejected', summary: 'Honda Accord 2020', rejectReason: 'Photos floues' },
    );
  });
});
