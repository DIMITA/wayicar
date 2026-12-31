import type { Response } from 'supertest';
import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  getBooking,
  inHours,
  readyRenter,
  requestBooking,
} from './support/bookings';
import { JPEG, staff } from './support/kyc';
import { deliveriesOf, lastNotificationOf } from './support/notifications';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

describe('WF-16 / MFC-12K Messagerie', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin);
  });
  afterAll(() => ctx.app.close());

  const dates = () => ({ vehicleId, startAt: inHours(ctx, 72), endAt: inHours(ctx, 96) });
  const pending = async (message?: string) =>
    (await requestBooking(ctx, renter, { ...dates(), message }).expect(201)).body.id as string;
  const paid = async () =>
    (await confirmedBooking(ctx, { renter, owner, admin }, dates(), { signContract: false }))
      .id as string;

  const get = (who: RegisteredAccount, path: string) =>
    ctx.http().get(path).set(bearer(who.accessToken));
  const send = (who: RegisteredAccount, id: string, body: string) =>
    ctx.http().post(`/bookings/${id}/messages`).set(bearer(who.accessToken)).send({ body });
  const attach = (who: RegisteredAccount, id: string, content: Buffer) =>
    ctx
      .http()
      .post(`/bookings/${id}/messages`)
      .set(bearer(who.accessToken))
      .attach('file', content, 'photo.jpg');
  const thread = async (
    who: RegisteredAccount,
    id: string,
    query = '',
  ): Promise<Response['body']> =>
    (await get(who, `/bookings/${id}/messages${query}`).expect(200)).body;
  const conversations = async (who: RegisteredAccount, query = ''): Promise<Response['body']> =>
    (await get(who, `/me/conversations${query}`).expect(200)).body;
  const arrange = (who: RegisteredAccount, id: string, body: object) =>
    ctx.http().patch(`/bookings/${id}/conversation`).set(bearer(who.accessToken)).send(body);

  describe('échanges', () => {
    it('réserve la conversation aux deux parties', async () => {
      const id = await pending();
      const stranger = await registerAccount(ctx);
      await get(stranger, `/bookings/${id}/messages`).expect(404);
      await send(stranger, id, 'Bonjour').expect(404);
      await get(admin, `/bookings/${id}/messages`).expect(404);
    });

    it('compte les non lus, puis montre l’accusé de lecture à l’auteur', async () => {
      const id = await pending();
      const { body: sent } = await send(renter, id, '  Bonjour, à quelle heure ?  ').expect(201);
      expect(sent).toMatchObject({
        body: 'Bonjour, à quelle heure ?',
        isMine: true,
        readAt: null,
      });

      const list = await conversations(owner);
      expect(list).toMatchObject({ total: 1, unreadTotal: 1 });
      expect(list.items[0]).toMatchObject({
        bookingId: id,
        role: 'OWNER',
        unreadCount: 1,
        lastMessage: { body: 'Bonjour, à quelle heure ?', isMine: false },
      });
      expect((await conversations(renter)).unreadTotal).toBe(0);

      await act(ctx, owner, id, 'messages/read').expect(204);
      expect((await conversations(owner)).unreadTotal).toBe(0);
      const { messages, conversation } = await thread(renter, id);
      expect(messages[0].readAt).not.toBeNull();
      expect(conversation.phone).toBeNull();
    });

    it('mêle les étapes de la réservation au fil', async () => {
      const { events, conversation } = await thread(renter, await paid());
      expect(events.map(({ text }: { text: string }) => text)).toEqual([
        'Demande de réservation envoyée',
        'Demande acceptée · paiement attendu',
        'Paiement reçu · réservation confirmée',
      ]);
      expect(conversation).toMatchObject({
        open: true,
        canWrite: true,
        contactsAllowed: true,
        phone: owner.phone,
      });
    });

    it('remonte le fil page par page', async () => {
      const id = await pending();
      for (const text of ['un', 'deux', 'trois']) await send(renter, id, text).expect(201);
      const last = await thread(owner, id, '?limit=2');
      expect(last.messages.map(({ body }: { body: string }) => body)).toEqual(['deux', 'trois']);
      expect(last.hasMore).toBe(true);
      const first = await thread(owner, id, `?limit=2&before=${last.messages[0].sequence}`);
      expect(first.messages.map(({ body }: { body: string }) => body)).toEqual(['un']);
      expect(first.hasMore).toBe(false);
    });

    it('refuse un message vide', async () => {
      const { body } = await send(renter, await pending(), '   ').expect(400);
      expect(body.code).toBe('MESSAGE_EMPTY');
    });

    it('prévient une seule fois pour une rafale de messages', async () => {
      const id = await pending();
      await send(renter, id, 'Bonjour').expect(201);
      await send(renter, id, 'Vous êtes là ?').expect(201);
      const first = await lastNotificationOf(ctx, owner.id, 'MESSAGE_RECEIVED');
      expect(first).toMatchObject({ linkType: 'CONVERSATION', linkId: id });
      expect((await deliveriesOf(ctx, first.id)).length).toBeGreaterThan(0);
      expect(
        await ctx.dataSource.query(
          `SELECT count(*)::int AS n FROM notifications WHERE "userId" = $1 AND template = 'MESSAGE_RECEIVED'`,
          [owner.id],
        ),
      ).toEqual([{ n: 1 }]);
    });
  });

  describe('coordonnées et pièces jointes', () => {
    it('masque les coordonnées avant le paiement, pas après', async () => {
      const id = await pending('Mon numéro : 01 97 12 45 67');
      expect((await getBooking(ctx, owner, id)).body.renterMessage).toBe('Mon numéro : [masqué]');
      const { body } = await send(renter, id, 'Appelez le +229 01 97 12 45 67').expect(201);
      expect(body).toMatchObject({ body: 'Appelez le [masqué]', masked: true });
      const { body: refused } = await attach(renter, id, JPEG).expect(409);
      expect(refused.code).toBe('MESSAGE_ATTACHMENT_LOCKED');
    });

    it('échange une photo une fois la réservation payée', async () => {
      const id = await paid();
      const { body: open } = await send(owner, id, 'Mon numéro : 01 97 12 45 67').expect(201);
      expect(open.masked).toBe(false);
      const { body: photo } = await attach(owner, id, JPEG).expect(201);
      expect(photo.attachment).toEqual({
        mime: 'image/jpeg',
        bytes: JPEG.length,
        durationMs: null,
      });
      const file = await get(renter, `/bookings/${id}/messages/${photo.id}/file`).expect(200);
      expect(file.headers['content-type']).toBe('image/jpeg');
      expect(file.body).toEqual(JPEG);
      await get(await registerAccount(ctx), `/bookings/${id}/messages/${photo.id}/file`).expect(
        404,
      );
      const { body } = await attach(owner, id, Buffer.from('MZ programme')).expect(400);
      expect(body.code).toBe('MESSAGE_ATTACHMENT_UNSUPPORTED');
    });
  });

  describe('rangement', () => {
    it('filtre, recherche, épingle et archive pour soi seul', async () => {
      const id = await pending();
      await send(renter, id, 'Le siège bébé est prévu').expect(201);
      expect((await conversations(owner, '?q=siège')).total).toBe(1);
      expect((await conversations(owner, '?q=100%25')).total).toBe(0);
      expect((await conversations(owner, '?filter=UNREAD')).total).toBe(1);
      expect((await conversations(owner, '?status=CONFIRMED')).total).toBe(0);

      await arrange(owner, id, { pinned: true }).expect(204);
      await arrange(owner, id, { archived: true }).expect(204);
      expect(await conversations(owner)).toMatchObject({ total: 0, archivedTotal: 1 });
      const { items } = await conversations(owner, '?filter=ARCHIVED');
      expect(items[0]).toMatchObject({ pinned: true, archived: true });
      expect((await conversations(renter)).total).toBe(1);

      await send(renter, id, 'Toujours là ?').expect(201);
      expect((await conversations(owner)).total).toBe(1);
    });

    it('exporte la conversation en CSV', async () => {
      const id = await pending();
      await send(renter, id, '=1+1').expect(201);
      const { text } = await get(owner, `/bookings/${id}/conversation/export`).expect(200);
      expect(text).toContain('date;auteur;message;piece_jointe;lu_le');
      expect(text).toContain("'=1+1");
    });

    it('enregistre les réponses rapides et la réponse automatique', async () => {
      const preferences = { quickReplies: ['Bien reçu !'], autoReply: 'Je réponds avant ce soir.' };
      await ctx
        .http()
        .put('/me/messaging-preferences')
        .set(bearer(owner.accessToken))
        .send(preferences)
        .expect(200, { ...preferences, autoTranslate: false });
      const id = await pending();
      await send(renter, id, 'Bonjour').expect(201);
      await send(renter, id, 'Encore moi').expect(201);
      const { messages } = await thread(renter, id);
      expect(messages.map(({ automatic }: { automatic: boolean }) => automatic)).toEqual([
        false,
        true,
        false,
      ]);
    });
  });

  describe('fin, blocage et signalement', () => {
    it('garde la conversation lisible après la clôture, sans pouvoir écrire', async () => {
      const id = await pending();
      await send(renter, id, 'Bonjour').expect(201);
      await act(ctx, owner, id, 'refuse', { reason: 'VEHICLE_UNAVAILABLE' }).expect(200);
      await send(renter, id, 'Dommage').expect(201);
      await ctx.dataSource.query(
        `UPDATE bookings SET "refusedAt" = "refusedAt" - interval '31 days' WHERE id = $1`,
        [id],
      );
      const { body } = await send(renter, id, 'Encore ?').expect(409);
      expect(body.code).toBe('CONVERSATION_CLOSED');
      expect((await thread(renter, id)).messages).toHaveLength(2);
    });

    it('bloque une personne, jamais pendant une location', async () => {
      const id = await pending();
      await act(ctx, owner, id, 'conversation/block').expect(204);
      const { body } = await send(renter, id, 'Bonjour').expect(403);
      expect(body.code).toBe('CONVERSATION_BLOCKED');
      expect((await thread(owner, id)).conversation).toMatchObject({
        blockedByMe: true,
        canWrite: false,
      });
      await act(ctx, owner, id, 'accept').expect(200);
      await ctx.dataSource.query(`UPDATE bookings SET status = 'CONFIRMED' WHERE id = $1`, [id]);
      await send(renter, id, 'Où est la voiture ?').expect(201);
      const { body: refused } = await act(ctx, owner, id, 'conversation/block').expect(409);
      expect(refused.code).toBe('CONVERSATION_BLOCK_FORBIDDEN');
    });

    it('le support ne lit que les conversations signalées, et l’accès est tracé', async () => {
      const support = await staff(ctx, 'SUPPORT');
      const id = await pending();
      const { body: message } = await send(renter, id, 'Payez-moi en espèces').expect(201);
      await get(support, `/admin/bookings/${id}/conversation`).expect(403);

      const reason = { reason: 'Demande un paiement hors de l’application' };
      await act(ctx, renter, id, `messages/${message.id}/report`, reason).expect(409);
      await act(ctx, owner, id, `messages/${message.id}/report`, reason).expect(204);
      await act(ctx, owner, id, `messages/${message.id}/report`, reason).expect(409);

      const { body: seen } = await get(support, `/admin/bookings/${id}/conversation`).expect(200);
      expect(seen.messages[0]).toMatchObject({
        body: 'Payez-moi en espèces',
        author: { role: 'RENTER' },
      });
      const { body: reports } = await get(support, '/admin/message-reports').expect(200);
      const decide = () =>
        ctx
          .http()
          .post(`/admin/message-reports/${reports.items[0].id}/decision`)
          .set(bearer(support.accessToken))
          .send({ uphold: true, reason: 'Paiement hors plateforme interdit' });
      await decide().expect(200);
      expect((await decide().expect(409)).body.code).toBe('MESSAGE_REPORT_DECIDED');

      expect((await thread(renter, id)).messages[0]).toMatchObject({
        body: 'Message retiré par Wayicar',
        hidden: true,
      });
      expect(await lastNotificationOf(ctx, renter.id, 'MESSAGE_HIDDEN')).toBeTruthy();
      const [{ n }] = await ctx.dataSource.query(
        `SELECT count(*)::int AS n FROM security_events WHERE type = 'CONVERSATION_STAFF_ACCESS'`,
      );
      expect(n).toBe(2);
      await get(renter, '/admin/message-reports').expect(403);
    });

    it('freine un envoi massif', async () => {
      const id = await pending();
      await ctx.dataSource.query(
        `INSERT INTO booking_messages ("bookingId", "authorId", "recipientId", body)
         SELECT $1, $2, $3, 'x' FROM generate_series(1, 60)`,
        [id, renter.id, owner.id],
      );
      const { body } = await send(renter, id, 'Encore').expect(429);
      expect(body.code).toBe('MESSAGE_TOO_MANY');
    });
  });
});
