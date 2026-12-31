import { AiGateway, AiQuestion, AiTask } from '../src/ai/ai-gateway';
import { ReviewContentCheck } from '../src/modules/reviews/review-content-check';
import { bearer, RegisteredAccount } from './support/accounts';
import { bookableVehicle, inHours, readyRenter, requestBooking } from './support/bookings';
import { staff } from './support/kyc';
import { publishedReviews, returnedBooking } from './support/reviews';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

const CONVERSATION = '5b0f3b56-0c0e-4a7e-9d0c-1f1f6a7c1a11';

describe('D-107 Assistant', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;
  const questions: AiQuestion[] = [];
  const tasks: AiTask[] = [];
  let reply = 'RAS';

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.clock.reset();
    questions.length = 0;
    tasks.length = 0;
    model(true);
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin);
  });
  afterAll(() => ctx.app.close());

  const model = (enabled: boolean) =>
    Object.assign(ctx.app.get(AiGateway), {
      enabled,
      ask: (question: AiQuestion) => {
        questions.push(question);
        return Promise.resolve({ answer: 'Bonjour.', conversationId: CONVERSATION });
      },
      complete: (task: AiTask) => {
        tasks.push(task);
        return Promise.resolve(reply);
      },
    });
  const ask = (who: RegisteredAccount, body: object) =>
    ctx.http().post('/me/assistant/messages').set(bearer(who.accessToken)).send(body);
  const setting = (key: string, value: unknown) =>
    ctx
      .http()
      .patch(`/admin/settings/${key}`)
      .set(bearer(admin.accessToken))
      .send({ value, reason: 'Essai' })
      .expect(200);

  it('répond avec la situation de la personne, sans les coordonnées de l’autre', async () => {
    const dates = { vehicleId, startAt: inHours(ctx, 72), endAt: inHours(ctx, 96) };
    const { body: booking } = await requestBooking(ctx, renter, dates).expect(201);
    const { body } = await ask(renter, { question: 'Où en est ma demande ?' }).expect(200);
    expect(body).toEqual({ answer: 'Bonjour.', conversationId: CONVERSATION });
    const [{ context }] = questions;
    expect(context).toContain(booking.reference);
    expect(context).toContain('locataire');
    expect(context).not.toContain(owner.phone);
    expect(context).not.toContain(renter.phone);
  });

  it('garde le fil de la conversation', async () => {
    await ask(renter, { question: 'Et ensuite ?', conversationId: CONVERSATION }).expect(200);
    expect(questions[0].conversationId).toBe(CONVERSATION);
  });

  it('se dit indisponible sans serveur, et disparaît de l’application', async () => {
    model(false);
    const { body } = await ask(renter, { question: 'Bonjour' }).expect(503);
    expect(body.code).toBe('AI_UNAVAILABLE');
    expect((await ctx.http().get('/config').expect(200)).body.features.assistant).toBe(false);
    model(true);
    expect((await ctx.http().get('/config').expect(200)).body.features.assistant).toBe(true);
  });

  it('limite les demandes de chacun', async () => {
    await setting('assistant.maxPerHour', 1);
    await ask(renter, { question: 'Bonjour' }).expect(200);
    expect((await ask(renter, { question: 'Encore' }).expect(429)).body.code).toBe('AI_TOO_MANY');
    await ask(owner, { question: 'Bonjour' }).expect(200);
  });

  describe('contrôle des avis', () => {
    const cases = () => ctx.dataSource.query<{ id: string }[]>(`SELECT id FROM review_cases`);
    const statuses = async () =>
      (await ctx.dataSource.query<{ status: string }[]>(`SELECT status FROM reviews`)).map(
        ({ status }) => status,
      );

    it('ouvre un dossier sans masquer l’avis, et ne relit pas deux fois', async () => {
      const parties = { renter, owner, admin };
      await publishedReviews(ctx, parties, await returnedBooking(ctx, parties, vehicleId));
      reply = 'RAS';
      const before = (await cases()).length;
      await ctx.dataSource.query(`UPDATE reviews SET "aiCheckedAt" = NULL`);
      await ctx.app.get(ReviewContentCheck).runDue();
      expect((await cases()).length).toBe(before);
      expect(tasks).toHaveLength(2);

      reply = 'SIGNALER : insulte';
      await ctx.dataSource.query(`UPDATE reviews SET "aiCheckedAt" = NULL`);
      await ctx.app.get(ReviewContentCheck).runDue();
      expect((await cases()).length).toBe(before + 2);
      // Signalé : encore visible pendant l'examen.
      expect(await statuses()).toEqual(['FLAGGED', 'FLAGGED']);
      await ctx.app.get(ReviewContentCheck).runDue();
      expect(tasks).toHaveLength(4);
    });
  });
});
