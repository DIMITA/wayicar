import { DeliveryFailure, FailureKind } from '../src/messaging/delivery-failure';
import { NotificationTemplate as T } from '../src/notifications/templates';
import { SettingsService } from '../src/settings/settings.service';
import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import {
  deliveriesOf,
  lastNotificationOf,
  notify,
  OverriddenSettings,
  registerDevice,
  updatePreferences,
} from './support/notifications';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

const MINUTE = 60_000;

/** HH:MM à Cotonou (UTC+1), décalé de `minutes`. */
const cotonouTime = (ctx: TestContext, minutes: number) =>
  new Date(ctx.clock.now().getTime() + 3_600_000 + minutes * MINUTE).toISOString().slice(11, 16);

describe('MFC-09A à 09C Notifications système, préférences et canaux', () => {
  let ctx: TestContext;
  let account: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp((builder) =>
      builder.overrideProvider(SettingsService).useValue(
        new OverriddenSettings({
          'notifications.smsPerUserPerHour': 3,
          'notifications.maxDevicesPerUser': 2,
        }),
      ),
    );
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.push.clear();
    ctx.notificationScheduler.clear();
    ctx.clock.reset();
    account = await registerAccount(ctx);
    ctx.messages.clear();
  });
  afterAll(() => ctx.app.close());

  const smsTo = () => ctx.messages.messagesTo(account.phone);
  const emailsTo = () => ctx.messages.messagesTo(account.email);

  describe('MFC-09A Notifications système', () => {
    it('enregistre la notification de bienvenue dans le centre et l’envoie par e-mail', async () => {
      const welcome = await lastNotificationOf(ctx, account.id, T.Welcome);
      expect(welcome).toMatchObject({ priority: 'NORMAL', title: 'Bienvenue sur Wayicar' });
      expect(await deliveriesOf(ctx, welcome.id)).toEqual([
        expect.objectContaining({ channel: 'EMAIL', status: 'SENT', attempts: 1 }),
      ]);
    });

    it('envoie une alerte critique sur tous les canaux, même désactivés', async () => {
      await updatePreferences(ctx, account, { channels: { SMS: false, EMAIL: false } }).expect(200);
      await notify(ctx, { userId: account.id, template: T.PasswordChanged });
      expect(smsTo()).toHaveLength(1);
      expect(emailsTo().map((message) => message.subject)).toEqual(['Mot de passe modifié']);
    });

    it('ne notifie qu’une fois le même événement (MFC-09A §6)', async () => {
      const event = {
        userId: account.id,
        template: T.KycExpiryReminder,
        eventKey: 'kyc-expiry:2026-12-01',
      };
      await notify(ctx, { ...event, params: { expiresOn: '01/12/2026' } });
      await notify(ctx, { ...event, params: { expiresOn: '01/12/2026' } });
      const [{ count }] = await ctx.dataSource.query<{ count: number }[]>(
        `SELECT COUNT(*)::int AS count FROM notifications WHERE "userId" = $1 AND template = $2`,
        [account.id, T.KycExpiryReminder],
      );
      expect(count).toBe(1);
    });

    it('journalise un destinataire introuvable sans faire échouer l’appelant', async () => {
      await expect(
        notify(ctx, { userId: '00000000-0000-4000-8000-000000000000', template: T.Welcome }),
      ).resolves.toBeUndefined();
      const rows = await ctx.dataSource.query<unknown[]>(
        `SELECT type FROM notification_events WHERE type = 'RECIPIENT_NOT_FOUND'`,
      );
      expect(rows).toHaveLength(1);
    });

    it('journalise chaque étape dans un journal en ajout seul', async () => {
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const notification = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      const events = await ctx.dataSource.query<{ type: string }[]>(
        `SELECT type FROM notification_events WHERE "notificationId" = $1 ORDER BY "occurredAt"`,
        [notification.id],
      );
      expect(events.map((event) => event.type)).toEqual(
        expect.arrayContaining(['CREATED', 'SCHEDULED', 'SENT']),
      );
      await expect(
        ctx.dataSource.query(`UPDATE notification_events SET type = 'SENT'`),
      ).rejects.toThrow(/ajout seul/);
    });
  });

  describe('MFC-09B Préférences utilisateur', () => {
    const preferences = () =>
      ctx.http().get('/me/notification-preferences').set(bearer(account.accessToken));

    it('part de la configuration par défaut', async () => {
      const { body } = await preferences().expect(200);
      expect(body).toMatchObject({
        status: 'DEFAULT',
        version: 0,
        channels: { PUSH: true, EMAIL: true, SMS: true },
        language: 'fr',
        quietHours: null,
        timezone: 'Africa/Porto-Novo',
        languages: ['fr'],
      });
      expect(body.categories).toMatchObject({ BOOKINGS: true, MARKETING: false });
      expect(body.mandatoryCategories).toEqual(['PAYMENTS', 'CONTRACTS', 'SECURITY']);
    });

    it('applique immédiatement un canal désactivé aux nouvelles notifications', async () => {
      await updatePreferences(ctx, account, { channels: { SMS: false } }).expect(200);
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      expect(smsTo()).toHaveLength(0);
      expect(emailsTo()).toHaveLength(1);
    });

    it('garde la notification dans le centre quand la catégorie est désactivée', async () => {
      await updatePreferences(ctx, account, { categories: { VEHICLES: false } }).expect(200);
      await notify(ctx, {
        userId: account.id,
        template: T.VehiclePublished,
        params: { vehicle: 'Toyota Corolla' },
      });
      expect(ctx.messages.sent).toHaveLength(0);
      const notification = await lastNotificationOf(ctx, account.id, T.VehiclePublished);
      expect(await deliveriesOf(ctx, notification.id)).toEqual([]);
    });

    it('refuse de désactiver une catégorie obligatoire', async () => {
      const { body } = await updatePreferences(ctx, account, {
        categories: { PAYMENTS: false },
      }).expect(422);
      expect(body.code).toBe('PREFERENCE_MANDATORY');
    });

    it('refuse des préférences incompatibles', async () => {
      const { body } = await updatePreferences(ctx, account, {
        quietHours: { start: '22:00', end: '22:00' },
      }).expect(422);
      expect(body.code).toBe('QUIET_HOURS_INVALID');
      await updatePreferences(ctx, account, { channels: { WHATSAPP: true } }).expect(422);
      await updatePreferences(ctx, account, { language: 'en' }).expect(422);
    });

    it('refuse une modification fondée sur une version dépassée (autre appareil)', async () => {
      await updatePreferences(ctx, account, { channels: { SMS: false }, version: 0 }).expect(200);
      const { body } = await updatePreferences(ctx, account, {
        channels: { PUSH: false },
        version: 0,
      }).expect(409);
      expect(body.code).toBe('PREFERENCES_VERSION_CHANGED');
      const { body: current } = await preferences().expect(200);
      expect(current).toMatchObject({
        status: 'CUSTOM',
        version: 1,
        channels: { SMS: false, PUSH: true },
      });
    });

    it('historise les modifications et réinitialise', async () => {
      await updatePreferences(ctx, account, { channels: { SMS: false } }).expect(200);
      const { body: reset } = await ctx
        .http()
        .post('/me/notification-preferences/reset')
        .set(bearer(account.accessToken))
        .expect(200);
      expect(reset).toMatchObject({ status: 'DEFAULT', channels: { SMS: true } });
      const { body } = await ctx
        .http()
        .get('/me/notification-preferences/history')
        .set(bearer(account.accessToken))
        .expect(200);
      expect(body.items.map((item: { reset: boolean }) => item.reset)).toEqual([true, false]);
      expect(body.items[1]).toMatchObject({
        actorRole: 'USER',
        after: { channels: { SMS: false } },
      });
    });

    it('reporte SMS et push pendant les heures de silence, pas l’e-mail', async () => {
      await registerDevice(ctx, account, 'jeton-android-silence-0001').expect(201);
      await updatePreferences(ctx, account, {
        quietHours: { start: cotonouTime(ctx, -60), end: cotonouTime(ctx, 120) },
      }).expect(200);
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      expect(smsTo()).toHaveLength(0);
      expect(ctx.push.sent).toHaveLength(0);
      expect(emailsTo()).toHaveLength(1);

      ctx.clock.advance(121 * MINUTE);
      await ctx.notificationScheduler.runDue();
      expect(smsTo()).toHaveLength(1);
      expect(ctx.push.sent).toHaveLength(1);
    });

    it('n’applique pas les heures de silence aux alertes critiques', async () => {
      await updatePreferences(ctx, account, {
        quietHours: { start: cotonouTime(ctx, -60), end: cotonouTime(ctx, 120) },
      }).expect(200);
      await notify(ctx, { userId: account.id, template: T.AccountLocked });
      expect(smsTo()).toHaveLength(1);
    });
  });

  describe('MFC-09C Canaux de diffusion', () => {
    it('envoie le push sur les appareils enregistrés, avec le contexte métier', async () => {
      await registerDevice(ctx, account, 'jeton-android-0000000001').expect(201);
      await notify(ctx, {
        userId: account.id,
        template: T.BookingAccepted,
        params: { reference: 'WAY-1234' },
        link: { type: 'BOOKING', id: '11111111-1111-4111-8111-111111111111' },
      });
      expect(ctx.push.sent).toHaveLength(1);
      expect(ctx.push.sent[0]).toMatchObject({
        tokens: ['jeton-android-0000000001'],
        data: { linkType: 'BOOKING', linkId: '11111111-1111-4111-8111-111111111111' },
      });
      expect(ctx.push.sent[0].title.length).toBeLessThanOrEqual(65);
      expect(ctx.push.sent[0].body.length).toBeLessThanOrEqual(178);
    });

    it('limite le nombre d’appareils par compte', async () => {
      for (const suffix of ['01', '02', '03']) {
        await registerDevice(ctx, account, `jeton-android-limite-00${suffix}`).expect(201);
        ctx.clock.advance(MINUTE);
      }
      const rows = await ctx.dataSource.query<{ token: string }[]>(
        `SELECT token FROM push_devices WHERE "userId" = $1 ORDER BY token`,
        [account.id],
      );
      expect(rows.map((row) => row.token)).toEqual([
        'jeton-android-limite-0002',
        'jeton-android-limite-0003',
      ]);
    });

    it('oublie un jeton expiré et bascule vers l’e-mail pour une notification obligatoire', async () => {
      await registerDevice(ctx, account, 'jeton-android-expire-0001').expect(201);
      await updatePreferences(ctx, account, { channels: { SMS: false, EMAIL: false } }).expect(200);
      ctx.push.expired.add('jeton-android-expire-0001');
      await notify(ctx, { userId: account.id, template: T.ContractToSign });
      const notification = await lastNotificationOf(ctx, account.id, T.ContractToSign);
      expect(await deliveriesOf(ctx, notification.id)).toEqual([
        expect.objectContaining({
          channel: 'PUSH',
          status: 'FAILED',
          lastErrorCode: 'TOKEN_EXPIRED',
        }),
        expect.objectContaining({
          channel: 'EMAIL',
          status: 'SENT',
          fallbackOf: expect.any(String),
        }),
      ]);
      const devices = await ctx.dataSource.query<unknown[]>(`SELECT id FROM push_devices`);
      expect(devices).toHaveLength(0);
    });

    it('relance un envoi après une panne passagère du fournisseur', async () => {
      ctx.messages.failing = true;
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const notification = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      expect((await deliveriesOf(ctx, notification.id)).map((d) => [d.channel, d.status])).toEqual([
        ['SMS', 'PENDING'],
        ['EMAIL', 'PENDING'],
      ]);

      ctx.messages.failing = false;
      ctx.clock.advance(31_000);
      await ctx.notificationScheduler.runDue();
      expect(await deliveriesOf(ctx, notification.id)).toEqual([
        expect.objectContaining({ channel: 'SMS', status: 'SENT', attempts: 2 }),
        expect.objectContaining({ channel: 'EMAIL', status: 'SENT', attempts: 2 }),
      ]);
    });

    it('abandonne après le nombre maximal de tentatives et le journalise', async () => {
      ctx.messages.failing = true;
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      for (const seconds of [31, 121, 601]) {
        ctx.clock.advance(seconds * 1000);
        await ctx.notificationScheduler.runDue();
      }
      const notification = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      expect(await deliveriesOf(ctx, notification.id)).toEqual([
        expect.objectContaining({ channel: 'SMS', status: 'FAILED', attempts: 4 }),
        expect.objectContaining({ channel: 'EMAIL', status: 'FAILED', attempts: 4 }),
      ]);
    });

    it('ne relance pas une adresse invalide', async () => {
      const original = ctx.messages.send.bind(ctx.messages);
      ctx.messages.send = (message) =>
        message.channel === 'SMS'
          ? Promise.reject(
              new DeliveryFailure('INVALID_DESTINATION', FailureKind.Permanent, 'Numéro invalide'),
            )
          : original(message);
      try {
        await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      } finally {
        ctx.messages.send = original;
      }
      const notification = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      const sms = (await deliveriesOf(ctx, notification.id)).find((d) => d.channel === 'SMS');
      expect(sms).toMatchObject({
        status: 'FAILED',
        attempts: 1,
        lastErrorCode: 'INVALID_DESTINATION',
      });
      expect(ctx.notificationScheduler.pending).toHaveLength(0);
    });

    it('plafonne les SMS non critiques par heure, jamais les critiques', async () => {
      for (let i = 0; i < 4; i += 1) {
        await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      }
      expect(smsTo()).toHaveLength(3);
      await notify(ctx, { userId: account.id, template: T.PasswordChanged });
      expect(smsTo()).toHaveLength(4);
      const limited = await ctx.dataSource.query<{ count: number }[]>(
        `SELECT COUNT(*)::int AS count FROM notification_deliveries WHERE "lastErrorCode" = 'USER_RATE_LIMIT'`,
      );
      expect(limited[0].count).toBe(1);
    });

    it('coupe un SMS trop long', async () => {
      await notify(ctx, {
        userId: account.id,
        template: T.BookingRefused,
        params: { reference: 'WAY-1', vehicle: 'Toyota', message: 'x '.repeat(400) },
      });
      expect(smsTo()[0].text.length).toBeLessThanOrEqual(320);
      expect(smsTo()[0].text.endsWith('…')).toBe(true);
      expect(emailsTo()[0].text.length).toBeGreaterThan(320);
    });

    it('supprime un appareil à la déconnexion', async () => {
      const { body } = await registerDevice(ctx, account, 'jeton-android-depart-0001').expect(201);
      await ctx
        .http()
        .delete(`/me/push-devices/${body.id}`)
        .set(bearer(account.accessToken))
        .expect(204);
      await ctx
        .http()
        .delete(`/me/push-devices/${body.id}`)
        .set(bearer(account.accessToken))
        .expect(404);
    });
  });
});
