import { Injectable } from '@nestjs/common';
import { Notification, NotificationService } from '../../src/notifications/notification.service';
import {
  DEFAULT_SETTINGS,
  SettingKey,
  Settings,
  SettingsService,
} from '../../src/settings/settings.service';
import { bearer, RegisteredAccount } from './accounts';
import { TestContext } from './test-app';

/** Paramètres abaissés pour atteindre les plafonds en quelques appels. */
@Injectable()
export class OverriddenSettings extends SettingsService {
  constructor(private readonly overrides: Partial<Settings>) {
    super();
  }

  get<K extends SettingKey>(key: K): Settings[K] {
    return this.overrides[key] ?? DEFAULT_SETTINGS[key];
  }
}

export const notify = (ctx: TestContext, notification: Notification) =>
  ctx.app.get(NotificationService).notify(notification);

export const inbox = (ctx: TestContext, account: RegisteredAccount, query = '') =>
  ctx.http().get(`/notifications${query}`).set(bearer(account.accessToken));

export async function deliveriesOf(ctx: TestContext, notificationId: string) {
  return await ctx.dataSource.query<
    {
      channel: string;
      status: string;
      attempts: number;
      destination: string | null;
      lastErrorCode: string | null;
      fallbackOf: string | null;
    }[]
  >(
    `SELECT channel, status, attempts, destination, "lastErrorCode", "fallbackOf"
       FROM notification_deliveries WHERE "notificationId" = $1 ORDER BY "createdAt", channel`,
    [notificationId],
  );
}

export async function lastNotificationOf(ctx: TestContext, userId: string, template?: string) {
  const rows = await ctx.dataSource.query<
    { id: string; template: string; priority: string; title: string; body: string }[]
  >(
    `SELECT * FROM notifications WHERE "userId" = $1 ${template ? 'AND template = $2' : ''}
      ORDER BY "createdAt" DESC, id DESC LIMIT 1`,
    template ? [userId, template] : [userId],
  );
  if (!rows[0]) throw new Error(`Aucune notification pour ${userId}`);
  return rows[0];
}

export const registerDevice = (ctx: TestContext, account: RegisteredAccount, token: string) =>
  ctx
    .http()
    .post('/me/push-devices')
    .set(bearer(account.accessToken))
    .send({ token, platform: 'ANDROID' });

export const updatePreferences = (
  ctx: TestContext,
  account: RegisteredAccount,
  body: Record<string, unknown>,
) => ctx.http().patch('/me/notification-preferences').set(bearer(account.accessToken)).send(body);
