import { get as httpGet, IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Response } from 'supertest';
import { AiGateway, AiTask } from '../src/ai/ai-gateway';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  inHours,
  readyRenter,
  requestBooking,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

const VOICE = Buffer.from('\0\0\0\x1cftypM4A \0\0\0\0hdlr\0\0\0\0\0\0\0\0soun');
const VIDEO = Buffer.from(
  '\0\0\0\x1cftypisom\0\0\0\0hdlr\0\0\0\0\0\0\0\0sounhdlr\0\0\0\0\0\0\0\0vide',
);

describe('D-102 Messagerie en direct, vocale et traduite', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;
  let port: number;
  const streams: IncomingMessage[] = [];

  beforeAll(async () => {
    ctx = await createTestApp();
    await ctx.app.listen(0, '127.0.0.1');
    port = (ctx.app.getHttpServer() as { address(): AddressInfo }).address().port;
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
  afterEach(() => streams.splice(0).forEach((stream) => stream.destroy()));
  afterAll(() => ctx.app.close());

  const dates = () => ({ vehicleId, startAt: inHours(ctx, 72), endAt: inHours(ctx, 96) });
  const pending = async () =>
    (await requestBooking(ctx, renter, dates()).expect(201)).body.id as string;
  const paid = async () =>
    (await confirmedBooking(ctx, { renter, owner, admin }, dates(), { signContract: false }))
      .id as string;
  const send = (who: RegisteredAccount, id: string, body: string) =>
    ctx.http().post(`/bookings/${id}/messages`).set(bearer(who.accessToken)).send({ body });
  const speak = (id: string, file: Buffer, durationMs: number) =>
    ctx
      .http()
      .post(`/bookings/${id}/messages`)
      .set(bearer(renter.accessToken))
      .field('durationMs', durationMs)
      .attach('file', file, 'vocal.m4a');
  const thread = async (who: RegisteredAccount, id: string): Promise<Response['body']> =>
    (await ctx.http().get(`/bookings/${id}/messages`).set(bearer(who.accessToken)).expect(200))
      .body;

  /** Connexion ouverte, comme celle de l'application. */
  const listen = (who: RegisteredAccount) =>
    new Promise<{ events: Record<string, unknown>[] }>((resolve, reject) => {
      const events: Record<string, unknown>[] = [];
      httpGet(
        { host: '127.0.0.1', port, path: '/me/live', headers: bearer(who.accessToken) },
        (stream) => {
          streams.push(stream);
          stream.on('error', () => undefined);
          stream.on('data', (chunk: Buffer) => {
            for (const [, data] of chunk.toString().matchAll(/^data: (.*)$/gm)) {
              events.push(JSON.parse(data) as Record<string, unknown>);
            }
          });
          resolve({ events });
        },
      ).on('error', reject);
    });
  const until = async (check: () => unknown) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await check()) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('Évènement jamais reçu.');
  };

  describe('en direct', () => {
    it('exige un compte connecté', () => ctx.http().get('/me/live').expect(401));

    it('annonce un message et sa lecture, sans leur contenu', async () => {
      const id = await pending();
      const { events } = await listen(owner);
      await send(renter, id, 'Bonjour, à quelle heure ?').expect(201);
      await until(() => events.some(({ type }) => type === 'MESSAGE'));
      expect(events).toContainEqual({ type: 'MESSAGE', bookingId: id });

      const heard = await listen(renter);
      await act(ctx, owner, id, 'messages/read').expect(204);
      await until(() => heard.events.some(({ type }) => type === 'READ'));
    });

    it('montre « en ligne » à la personne qui a une réservation en commun', async () => {
      const id = await pending();
      expect((await thread(renter, id)).conversation.counterpart).toMatchObject({
        online: false,
        lastSeenAt: null,
      });
      await listen(owner);
      await until(async () => (await thread(renter, id)).conversation.counterpart.lastSeenAt);
      expect((await thread(renter, id)).conversation.counterpart.online).toBe(true);
    });

    it('cache la présence de qui ne veut pas la montrer', async () => {
      const id = await pending();
      await ctx
        .http()
        .patch('/me/settings')
        .set(bearer(owner.accessToken))
        .send({ privacy: { showPhoto: true, showCity: true, showPresence: false } })
        .expect(200);
      await listen(owner);
      expect((await thread(renter, id)).conversation.counterpart).toMatchObject({
        online: false,
        lastSeenAt: null,
      });
    });
  });

  describe('message vocal', () => {
    it('s’envoie et s’écoute une fois la réservation payée', async () => {
      const id = await paid();
      const { body } = await speak(id, VOICE, 4200).expect(201);
      expect(body.attachment).toEqual({
        mime: 'audio/mp4',
        bytes: VOICE.length,
        durationMs: 4200,
      });
      const file = await ctx
        .http()
        .get(`/bookings/${id}/messages/${body.id}/file`)
        .set(bearer(owner.accessToken))
        .expect(200);
      expect(file.headers['content-type']).toBe('audio/mp4');
    });

    it('attend le paiement, comme toute pièce jointe', async () => {
      const { body } = await speak(await pending(), VOICE, 4200).expect(409);
      expect(body.code).toBe('MESSAGE_ATTACHMENT_LOCKED');
    });

    it('refuse un enregistrement trop long ou une vidéo', async () => {
      const id = await paid();
      expect((await speak(id, VOICE, 121_000).expect(400)).body.code).toBe(
        'MESSAGE_VOICE_TOO_LONG',
      );
      expect((await speak(id, VIDEO, 4200).expect(400)).body.code).toBe(
        'MESSAGE_ATTACHMENT_UNSUPPORTED',
      );
    });
  });

  describe('traduction et résumé', () => {
    const tasks: AiTask[] = [];
    beforeEach(() => {
      tasks.length = 0;
      Object.assign(ctx.app.get(AiGateway), {
        enabled: true,
        complete: (task: AiTask) => {
          tasks.push(task);
          return Promise.resolve('Texte du modèle');
        },
      });
    });
    const post = (who: RegisteredAccount, path: string) =>
      ctx.http().post(path).set(bearer(who.accessToken));

    it('traduit un message une seule fois et le garde dans le fil', async () => {
      const id = await pending();
      const { body: sent } = await send(renter, id, 'See you at 9').expect(201);
      const path = `/bookings/${id}/messages/${sent.id}/translation`;
      const { body } = await post(owner, path).expect(200);
      expect(body).toEqual({ language: 'fr', text: 'Texte du modèle' });
      await post(owner, path).expect(200);
      expect(tasks).toHaveLength(1);
      expect(tasks[0].content).toBe('See you at 9');
      expect((await thread(owner, id)).messages[0].translation).toBe('Texte du modèle');
    });

    it('résume la conversation pour ses deux participants seulement', async () => {
      const id = await pending();
      await send(renter, id, 'Rendez-vous à 9 h').expect(201);
      await post(owner, `/bookings/${id}/conversation/summary`).expect(200);
      expect(tasks[0].content).toContain('Locataire : Rendez-vous à 9 h');
      await post(admin, `/bookings/${id}/conversation/summary`).expect(404);
    });
  });
});
