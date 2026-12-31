import { NotificationTemplate as T } from '../src/notifications/templates';
import { SettingsService } from '../src/settings/settings.service';
import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import { staff } from './support/kyc';
import { inbox, lastNotificationOf, notify, OverriddenSettings } from './support/notifications';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

const DAY = 86_400_000;
const WEBHOOK_SECRET = 'secret-des-accuses-de-reception-0123456789';

describe('MFC-09D à 09F Centre de notifications, campagnes et historique', () => {
  let ctx: TestContext;
  let account: RegisteredAccount;
  let admin: RegisteredAccount;
  let support: RegisteredAccount;

  beforeAll(async () => {
    process.env.NOTIFICATIONS_WEBHOOK_SECRET = WEBHOOK_SECRET;
    ctx = await createTestApp((builder) =>
      builder.overrideProvider(SettingsService).useValue(
        new OverriddenSettings({
          'notifications.campaignApprovalThreshold': 2,
          'notifications.campaignBatchSize': 2,
          'notifications.campaignFailureAlertMinimum': 4,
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
    admin = await staff(ctx, 'ADMIN');
    support = await staff(ctx, 'SUPPORT');
    ctx.messages.clear();
  });
  afterAll(async () => {
    delete process.env.NOTIFICATIONS_WEBHOOK_SECRET;
    await ctx.app.close();
  });

  const act = (who: RegisteredAccount, id: string, action: string) =>
    ctx.http().post(`/notifications/${id}/${action}`).set(bearer(who.accessToken));

  describe('MFC-09D Centre de notifications', () => {
    it('liste les notifications, alertes critiques non lues en tête, avec le compteur', async () => {
      await notify(ctx, {
        userId: account.id,
        template: T.BookingAccepted,
        params: { reference: 'WAY-1' },
      });
      await notify(ctx, { userId: account.id, template: T.PasswordChanged });
      ctx.clock.advance(1000);
      await notify(ctx, {
        userId: account.id,
        template: T.ContractToSign,
        link: { type: 'BOOKING', id: '11111111-1111-4111-8111-111111111111' },
      });
      const { body } = await inbox(ctx, account).expect(200);
      expect(body.unreadCount).toBe(4);
      expect(body.items.map((item: { title: string }) => item.title)).toEqual([
        'Mot de passe modifié',
        'Contrat à signer',
        'Demande acceptée',
        'Bienvenue sur Wayicar',
      ]);
      expect(body.items[1]).toMatchObject({
        category: 'CONTRACTS',
        priority: 'HIGH',
        status: 'UNREAD',
        link: { type: 'BOOKING', id: '11111111-1111-4111-8111-111111111111' },
      });
    });

    it('marque lu, non lu, archive, désarchive et supprime logiquement', async () => {
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const { id } = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      expect((await act(account, id, 'read').expect(200)).body).toMatchObject({
        status: 'READ',
        read: true,
      });
      expect((await act(account, id, 'unread').expect(200)).body.status).toBe('UNREAD');
      await act(account, id, 'archive').expect(200);
      expect((await inbox(ctx, account).expect(200)).body.items).toHaveLength(1);
      expect((await inbox(ctx, account, '?view=archived').expect(200)).body.items).toHaveLength(1);
      await act(account, id, 'unarchive').expect(200);
      await ctx.http().delete(`/notifications/${id}`).set(bearer(account.accessToken)).expect(204);
      await ctx.http().get(`/notifications/${id}`).set(bearer(account.accessToken)).expect(404);
      const [row] = await ctx.dataSource.query<{ status: string; deletedAt: Date | null }[]>(
        `SELECT status, "deletedAt" FROM notifications WHERE id = $1`,
        [id],
      );
      expect(row.status).toBe('DELETED');
      const events = await ctx.dataSource.query<{ type: string }[]>(
        `SELECT type FROM notification_events WHERE "notificationId" = $1 AND "actorRole" = 'USER' ORDER BY "occurredAt"`,
        [id],
      );
      expect(events.map((event) => event.type)).toEqual([
        'MARKED_READ',
        'MARKED_UNREAD',
        'ARCHIVED',
        'UNARCHIVED',
        'DELETED',
      ]);
    });

    it('garde visible une alerte critique tant qu’elle n’est pas lue', async () => {
      await notify(ctx, { userId: account.id, template: T.AccountLocked });
      const { id } = await lastNotificationOf(ctx, account.id, T.AccountLocked);
      const { body } = await act(account, id, 'archive').expect(409);
      expect(body.code).toBe('NOTIFICATION_CRITICAL_UNACKNOWLEDGED');
      await act(account, id, 'read').expect(200);
      await act(account, id, 'archive').expect(200);
    });

    it('filtre par catégorie, non lues et texte', async () => {
      await notify(ctx, {
        userId: account.id,
        template: T.BookingAccepted,
        params: { reference: 'WAY-7788' },
      });
      await notify(ctx, {
        userId: account.id,
        template: T.PayoutPaid,
        params: { amount: '35 000 FCFA' },
      });
      const byCategory = await inbox(ctx, account, '?category=PAYMENTS').expect(200);
      expect(byCategory.body.items.map((item: { category: string }) => item.category)).toEqual([
        'PAYMENTS',
      ]);
      const bySearch = await inbox(ctx, account, '?q=WAY-7788').expect(200);
      expect(bySearch.body.items).toHaveLength(1);
      await inbox(ctx, account, '?category=INCONNUE').expect(400);
    });

    it('marque tout comme lu', async () => {
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const { body } = await ctx
        .http()
        .post('/notifications/read-all')
        .set(bearer(account.accessToken))
        .send({})
        .expect(200);
      expect(body).toEqual({ updated: 2, unreadCount: 0 });
      const count = await ctx
        .http()
        .get('/notifications/unread-count')
        .set(bearer(account.accessToken))
        .expect(200);
      expect(count.body).toEqual({ unreadCount: 0 });
    });

    it('refuse l’accès aux notifications d’un autre utilisateur', async () => {
      const other = await registerAccount(ctx);
      const { id } = await lastNotificationOf(ctx, other.id, T.Welcome);
      await ctx.http().get(`/notifications/${id}`).set(bearer(account.accessToken)).expect(404);
      await act(account, id, 'read').expect(404);
    });

    it('n’affiche plus une notification expirée', async () => {
      ctx.clock.advance(181 * DAY);
      const { body } = await inbox(ctx, account).expect(200);
      expect(body.items).toHaveLength(0);
      expect(body.unreadCount).toBe(0);
    });

    it('plafonne la taille d’une page', async () => {
      const { body } = await inbox(ctx, account, '?pageSize=200').expect(200);
      expect(body).toMatchObject({ page: 1, pageSize: 50 });
      await inbox(ctx, account, '?pageSize=500').expect(400);
    });
  });

  describe('MFC-09E Campagnes et messages administratifs', () => {
    const MESSAGE = {
      type: 'ADMINISTRATIVE',
      title: 'Maintenance prévue',
      body: 'Bonjour {firstName}, l’application sera indisponible dimanche de 2 h à 4 h.',
      channels: ['EMAIL', 'SMS'],
    };

    const create = (who: RegisteredAccount, body: Record<string, unknown> = MESSAGE) =>
      ctx.http().post('/admin/campaigns').set(bearer(who.accessToken)).send(body);
    const campaignAction = (who: RegisteredAccount, id: string, action: string, body = {}) =>
      ctx.http().post(`/admin/campaigns/${id}/${action}`).set(bearer(who.accessToken)).send(body);

    it('crée, prévisualise, teste puis diffuse un message à un petit segment', async () => {
      const { body: draft } = await create(support).expect(201);
      expect(draft).toMatchObject({ status: 'DRAFT', authorId: support.id });

      const { body: preview } = await ctx
        .http()
        .get(`/admin/campaigns/${draft.id}/preview`)
        .set(bearer(support.accessToken))
        .expect(200);
      expect(preview.recipients).toBe(1);
      expect(preview.sms).toBe(
        'Bonjour Awa, l’application sera indisponible dimanche de 2 h à 4 h.',
      );

      const { body: test } = await campaignAction(support, draft.id, 'test').expect(200);
      expect(test).toEqual({ sent: true, channels: ['EMAIL', 'SMS'] });
      expect(ctx.messages.messagesTo(support.phone)[0].text).toContain('indisponible');
      expect(ctx.messages.messagesTo(account.phone)).toHaveLength(0);

      const { body: done } = await campaignAction(support, draft.id, 'submit').expect(200);
      expect(done.status).toBe('COMPLETED');
      expect(done.report).toMatchObject({ targeted: 1, notified: 1, sent: 2, failed: 0 });
      expect(ctx.messages.messagesTo(account.phone)).toHaveLength(1);
      const notification = await lastNotificationOf(ctx, account.id);
      expect(notification).toMatchObject({ title: 'Maintenance prévue', priority: 'NORMAL' });

      const completed = await lastNotificationOf(ctx, support.id, T.CampaignCompleted);
      expect(completed.body).toContain('1 destinataires');
    });

    it('demande une validation au-delà du seuil, par un autre membre de l’équipe', async () => {
      await registerAccount(ctx);
      await registerAccount(ctx);
      const { body: draft } = await create(support).expect(201);
      const { body: pending } = await campaignAction(support, draft.id, 'submit').expect(200);
      expect(pending).toMatchObject({ status: 'PENDING_APPROVAL', report: { targeted: 3 } });
      const asked = await lastNotificationOf(ctx, admin.id, T.CampaignApprovalRequired);
      expect(asked.body).toContain('3 destinataires');

      await campaignAction(support, draft.id, 'approve').expect(403);
      const { body: done } = await campaignAction(admin, draft.id, 'approve').expect(200);
      expect(done).toMatchObject({ status: 'COMPLETED', approvedBy: admin.id, processedCount: 3 });
      expect(done.report.notified).toBe(3);
    });

    it('refuse que l’administrateur valide sa propre campagne', async () => {
      await registerAccount(ctx);
      await registerAccount(ctx);
      const { body: draft } = await create(admin).expect(201);
      await campaignAction(admin, draft.id, 'submit').expect(200);
      const { body } = await campaignAction(admin, draft.id, 'approve').expect(403);
      expect(body.code).toBe('CAMPAIGN_SELF_APPROVAL');
    });

    it('bloque un segment vide (CMP-001)', async () => {
      const { body: draft } = await create(support, {
        ...MESSAGE,
        segment: { cities: ['Tombouctou'] },
      }).expect(201);
      const { body } = await campaignAction(support, draft.id, 'submit').expect(422);
      expect(body.code).toBe('CAMPAIGN_SEGMENT_EMPTY');
    });

    it('refuse un modèle incomplet (CMP-002) et un texte trop long', async () => {
      const { body } = await create(support, { ...MESSAGE, body: 'Bonjour {prenom}' }).expect(422);
      expect(body.code).toBe('CAMPAIGN_TEMPLATE_INCOMPLETE');
      const tooLong = await create(support, { ...MESSAGE, body: 'x'.repeat(1001) }).expect(422);
      expect(tooLong.body.code).toBe('CAMPAIGN_BODY_TOO_LONG');
    });

    it('réserve les campagnes de sécurité à l’administration et les envoie en critique', async () => {
      const security = { ...MESSAGE, type: 'SECURITY', title: 'Alerte fraude', channels: ['SMS'] };
      await create(support, security).expect(403);
      const { body: draft } = await create(admin, security).expect(201);
      await campaignAction(admin, draft.id, 'submit').expect(200);
      const notification = await lastNotificationOf(ctx, account.id);
      expect(notification).toMatchObject({ title: 'Alerte fraude', priority: 'CRITICAL' });
    });

    it('n’envoie le marketing qu’aux personnes qui ont donné leur accord (RM-01, CMP-004)', async () => {
      const marketing = { ...MESSAGE, type: 'MARKETING', title: 'Offre de rentrée' };
      await create(support, marketing).expect(403);
      const { body: draft } = await create(admin, marketing).expect(201);
      await campaignAction(admin, draft.id, 'submit').expect(422);

      const consent = (enabled: boolean) =>
        ctx
          .http()
          .patch('/me/notification-preferences')
          .set(bearer(account.accessToken))
          .send({ categories: { MARKETING: enabled } })
          .expect(200);
      await consent(true);
      const { body: done } = await campaignAction(admin, draft.id, 'submit').expect(200);
      expect(done.report).toMatchObject({ targeted: 1, notified: 1 });
      expect(await lastNotificationOf(ctx, account.id)).toMatchObject({
        title: 'Offre de rentrée',
      });

      await consent(false);
      const { body: next } = await create(admin, { ...marketing, title: 'Autre offre' });
      await campaignAction(admin, next.id, 'submit').expect(422);
    });

    it('alerte avant un double envoi involontaire (CMP-006)', async () => {
      const { body: first } = await create(support).expect(201);
      await campaignAction(support, first.id, 'submit').expect(200);
      const { body: second } = await create(support).expect(201);
      const { body } = await campaignAction(support, second.id, 'submit').expect(409);
      expect(body).toMatchObject({ code: 'CAMPAIGN_DUPLICATE', details: { campaignId: first.id } });
      await campaignAction(support, second.id, 'submit', { confirmDuplicate: true }).expect(200);
      // Le même destinataire reçoit le second message, distinct du premier.
      expect(ctx.messages.messagesTo(account.phone)).toHaveLength(2);
    });

    it('planifie, puis annule avant l’envoi (RM-07)', async () => {
      const scheduledAt = new Date(ctx.clock.now().getTime() + DAY).toISOString();
      const { body: draft } = await create(support, { ...MESSAGE, scheduledAt }).expect(201);
      const { body: scheduled } = await campaignAction(support, draft.id, 'submit').expect(200);
      expect(scheduled.status).toBe('SCHEDULED');
      expect(ctx.messages.messagesTo(account.phone)).toHaveLength(0);
      const { body: cancelled } = await campaignAction(support, draft.id, 'cancel', {
        reason: 'Maintenance reportée',
      }).expect(200);
      expect(cancelled).toMatchObject({
        status: 'CANCELLED',
        statusReason: 'Maintenance reportée',
      });
      ctx.clock.advance(DAY + 1000);
      await ctx.notificationScheduler.runDue();
      expect(ctx.messages.messagesTo(account.phone)).toHaveLength(0);
      await campaignAction(support, draft.id, 'cancel').expect(409);
    });

    it('suspend puis reprend une campagne planifiée', async () => {
      const scheduledAt = new Date(ctx.clock.now().getTime() + DAY).toISOString();
      const { body: draft } = await create(support, { ...MESSAGE, scheduledAt }).expect(201);
      await campaignAction(support, draft.id, 'submit').expect(200);
      await campaignAction(support, draft.id, 'suspend').expect(200);
      ctx.clock.advance(DAY + 1000);
      await ctx.notificationScheduler.runDue();
      expect(ctx.messages.messagesTo(account.phone)).toHaveLength(0);
      const { body } = await campaignAction(support, draft.id, 'resume').expect(200);
      expect(body.status).toBe('COMPLETED');
      expect(ctx.messages.messagesTo(account.phone)).toHaveLength(1);
    });

    it('se suspend d’elle-même sur un taux d’échec anormal et prévient son auteur', async () => {
      await registerAccount(ctx);
      await registerAccount(ctx);
      await registerAccount(ctx);
      const { body: draft } = await create(admin).expect(201);
      await campaignAction(admin, draft.id, 'submit').expect(200);
      await campaignAction(support, draft.id, 'approve').expect(403);
      const other = await staff(ctx, 'ADMIN');
      ctx.messages.failing = true;
      const { body: suspended } = await campaignAction(other, draft.id, 'approve').expect(200);
      ctx.messages.failing = false;
      expect(suspended).toMatchObject({
        status: 'SUSPENDED',
        statusReason: 'Taux d’échec anormal',
      });
      const alert = await lastNotificationOf(ctx, admin.id, T.CampaignFailureAlert);
      expect(alert.title).toBe('Campagne suspendue');
    });

    it('n’est pas accessible aux utilisateurs', async () => {
      await create(account).expect(403);
    });
  });

  describe('MFC-09F Historique et suivi', () => {
    it('retrouve les envois d’un utilisateur avec leurs statuts et leur journal', async () => {
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const { body } = await ctx
        .http()
        .get(`/admin/notifications?userId=${account.id}&channel=SMS`)
        .set(bearer(support.accessToken))
        .expect(200);
      expect(body.total).toBe(1);
      expect(body.items[0]).toMatchObject({ template: T.BookingAccepted, userId: account.id });
      expect(body.items[0].deliveries.map((d: { channel: string }) => d.channel)).toEqual([
        'SMS',
        'EMAIL',
      ]);
      expect(body.items[0].deliveries[0].destination).not.toContain(account.phone.slice(-6));

      const { body: detail } = await ctx
        .http()
        .get(`/admin/notifications/${body.items[0].id}`)
        .set(bearer(support.accessToken))
        .expect(200);
      expect(detail.events.map((event: { type: string }) => event.type)).toEqual(
        expect.arrayContaining(['CREATED', 'SCHEDULED', 'SENT']),
      );
    });

    it('relance un envoi en échec (support)', async () => {
      const original = ctx.messages.send.bind(ctx.messages);
      ctx.messages.send = (message) =>
        message.channel === 'SMS' ? Promise.reject(new Error('panne')) : original(message);
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      ctx.messages.send = original;
      ctx.notificationScheduler.clear();
      const { id } = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      await ctx.dataSource.query(
        `UPDATE notification_deliveries SET status = 'FAILED', "nextAttemptAt" = NULL WHERE channel = 'SMS'`,
      );
      await ctx
        .http()
        .post(`/admin/notifications/${id}/resend`)
        .set(bearer(account.accessToken))
        .send({})
        .expect(403);
      const { body } = await ctx
        .http()
        .post(`/admin/notifications/${id}/resend`)
        .set(bearer(support.accessToken))
        .send({})
        .expect(200);
      expect(
        body.deliveries.map((d: { channel: string; status: string }) => [d.channel, d.status]),
      ).toEqual([
        ['SMS', 'FAILED'],
        ['EMAIL', 'SENT'],
        ['SMS', 'SENT'],
      ]);
      expect(body.events.map((event: { type: string }) => event.type)).toContain('RESENT');
      await ctx
        .http()
        .post(`/admin/notifications/${id}/resend`)
        .set(bearer(support.accessToken))
        .send({})
        .expect(200);
    });

    it('refuse une relance sans envoi en échec', async () => {
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const { id } = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      const { body } = await ctx
        .http()
        .post(`/admin/notifications/${id}/resend`)
        .set(bearer(support.accessToken))
        .send({})
        .expect(409);
      expect(body.code).toBe('NOTHING_TO_RESEND');
    });

    it('exporte l’historique en CSV, destinataires masqués', async () => {
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const response = await ctx
        .http()
        .get(`/admin/notifications/export?userId=${account.id}`)
        .set(bearer(support.accessToken))
        .expect(200);
      expect(response.headers['content-type']).toContain('text/csv');
      expect(response.text.split('\n')[0]).toContain('canal;destinataire;statut');
      expect(response.text).toContain('BOOKING_ACCEPTED');
      expect(response.text).not.toContain(account.phone);
      expect(response.text).not.toContain(account.email);
    });

    it('calcule la délivrabilité par canal', async () => {
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const { body } = await ctx
        .http()
        .get('/admin/notifications/stats')
        .set(bearer(admin.accessToken))
        .expect(200);
      const sms = body.channels.find((row: { channel: string }) => row.channel === 'SMS');
      expect(sms).toMatchObject({ total: 1, sent: 1, failed: 0, deliverabilityRate: 100 });
    });

    it('applique les accusés de réception du fournisseur', async () => {
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const { id } = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      await ctx.dataSource.query(
        `UPDATE notification_deliveries SET "providerMessageId" = 'sms-42' WHERE channel = 'SMS' AND "notificationId" = $1`,
        [id],
      );
      const receipt = (secret: string, body: Record<string, unknown>) =>
        ctx
          .http()
          .post('/webhooks/notifications/receipts')
          .set('X-Webhook-Secret', secret)
          .send(body);
      await receipt('mauvais-secret', { providerMessageId: 'sms-42', status: 'delivered' }).expect(
        401,
      );
      await receipt(WEBHOOK_SECRET, { providerMessageId: 'sms-42', status: 'delivered' }).expect(
        202,
      );
      expect(
        (await receipt(WEBHOOK_SECRET, { providerMessageId: 'sms-42', status: 'sent' }).expect(202))
          .body,
      ).toEqual({
        applied: false,
      });
      expect(
        (
          await receipt(WEBHOOK_SECRET, { providerMessageId: 'sms-42', status: 'bizarre' }).expect(
            202,
          )
        ).body,
      ).toEqual({ applied: false });
      const [row] = await ctx.dataSource.query<{ status: string }[]>(
        `SELECT status FROM notification_deliveries WHERE "providerMessageId" = 'sms-42'`,
      );
      expect(row.status).toBe('DELIVERED');
      const unknown = await ctx.dataSource.query<unknown[]>(
        `SELECT 1 FROM notification_events WHERE type = 'RECEIPT_UNKNOWN'`,
      );
      expect(unknown).toHaveLength(1);
    });

    it('marque le push comme lu quand l’utilisateur ouvre la notification', async () => {
      await ctx
        .http()
        .post('/me/push-devices')
        .set(bearer(account.accessToken))
        .send({ token: 'jeton-android-lecture-0001', platform: 'ANDROID' })
        .expect(201);
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const { id } = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      await act(account, id, 'read').expect(200);
      const [push] = await ctx.dataSource.query<{ status: string }[]>(
        `SELECT status FROM notification_deliveries WHERE "notificationId" = $1 AND channel = 'PUSH'`,
        [id],
      );
      expect(push.status).toBe('READ');
    });

    it('purge selon la politique de rétention et supprime définitivement (administration)', async () => {
      await notify(ctx, { userId: account.id, template: T.BookingAccepted });
      const { id } = await lastNotificationOf(ctx, account.id, T.BookingAccepted);
      await ctx
        .http()
        .delete(`/admin/notifications/${id}`)
        .set(bearer(support.accessToken))
        .expect(403);
      await ctx
        .http()
        .delete(`/admin/notifications/${id}`)
        .set(bearer(admin.accessToken))
        .expect(204);

      ctx.clock.advance(731 * DAY);
      await ctx
        .http()
        .post('/admin/notifications/purge')
        .set(bearer(support.accessToken))
        .expect(403);
      const { body } = await ctx
        .http()
        .post('/admin/notifications/purge')
        .set(bearer(admin.accessToken))
        .expect(200);
      expect(body.purged).toBeGreaterThanOrEqual(3);
      const events = await ctx.dataSource.query<{ type: string }[]>(
        `SELECT type FROM notification_events WHERE type IN ('HARD_DELETED', 'PURGED')`,
      );
      expect(events).toHaveLength(2);
    });
  });

  describe('Modèles versionnés et préférences d’un autre utilisateur', () => {
    it('publie une nouvelle version d’un modèle, puis revient à la version d’origine', async () => {
      const path = `/admin/notification-templates/${T.BookingAccepted}/versions`;
      await ctx
        .http()
        .post(path)
        .set(bearer(support.accessToken))
        .send({ subject: 'Acceptée', body: 'Bonjour {firstName}' })
        .expect(403);
      const invalid = await ctx
        .http()
        .post(path)
        .set(bearer(admin.accessToken))
        .send({ subject: 'Acceptée', body: 'Bonjour {firstName}, {iban}' })
        .expect(422);
      expect(invalid.body.code).toBe('TEMPLATE_INCOMPLETE');
      const { body: version } = await ctx
        .http()
        .post(path)
        .set(bearer(admin.accessToken))
        .send({
          subject: 'Votre demande {reference} est acceptée',
          body: 'Bonne nouvelle {firstName} !',
        })
        .expect(201);
      expect(version).toMatchObject({ version: 2, customized: true });

      await notify(ctx, {
        userId: account.id,
        template: T.BookingAccepted,
        params: { reference: 'WAY-9' },
      });
      const custom = await ctx.dataSource.query<{ title: string; templateVersion: number }[]>(
        `SELECT title, "templateVersion" FROM notifications WHERE template = $1`,
        [T.BookingAccepted],
      );
      expect(custom).toEqual([{ title: 'Votre demande WAY-9 est acceptée', templateVersion: 2 }]);

      await ctx.http().post(`${path}/1/activate`).set(bearer(admin.accessToken)).expect(200);
      const { body: history } = await ctx
        .http()
        .get(path)
        .set(bearer(support.accessToken))
        .expect(200);
      expect(
        history.items.map((item: { version: number; active: boolean }) => [
          item.version,
          item.active,
        ]),
      ).toEqual([
        [2, false],
        [1, true],
      ]);
      await ctx
        .http()
        .post('/admin/notification-templates/INCONNU/versions')
        .set(bearer(admin.accessToken))
        .send({ subject: 'a', body: 'b' })
        .expect(404);
    });

    it('laisse l’administration seule modifier les préférences d’un autre utilisateur', async () => {
      const path = `/admin/users/${account.id}/notification-preferences`;
      await ctx.http().get(path).set(bearer(support.accessToken)).expect(200);
      await ctx
        .http()
        .patch(path)
        .set(bearer(support.accessToken))
        .send({ channels: { SMS: false } })
        .expect(403);
      const { body } = await ctx
        .http()
        .patch(path)
        .set(bearer(admin.accessToken))
        .send({ channels: { SMS: false } })
        .expect(200);
      expect(body.channels.SMS).toBe(false);
      const { body: history } = await ctx
        .http()
        .get('/me/notification-preferences/history')
        .set(bearer(account.accessToken))
        .expect(200);
      expect(history.items[0].actorRole).toBe('ADMIN');
    });
  });
});
