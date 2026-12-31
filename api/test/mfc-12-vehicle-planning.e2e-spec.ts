import type { Response } from 'supertest';
import { PeriodicTasks } from '../src/common/jobs/periodic-tasks';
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
import { lastNotificationOf } from './support/notifications';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { isoIn, PDF, setPricing, uniquePlate, verifiedOwner } from './support/vehicles';

const day = (days: number) => isoIn(days).slice(0, 10);

describe('MFC-12 B, C, D, E, I Gestion du parc', () => {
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

  const send = (method: 'post' | 'put' | 'delete', path: string, body?: object, who = owner) =>
    ctx.http()[method](path).set(bearer(who.accessToken)).send(body);
  const get = async (path: string, who = owner): Promise<Response['body']> =>
    (await ctx.http().get(path).set(bearer(who.accessToken)).expect(200)).body;
  const mine = () => `/me/vehicles/${vehicleId}`;
  const blocks = async () => {
    const { entries } = await get(`${mine()}/calendar?from=${isoIn(-1)}&to=${isoIn(200)}`);
    return entries as { id: string; startAt: string; note: string | null }[];
  };
  /** Prochain samedi à plus de 7 jours, en jours. */
  const saturday = () =>
    Array.from({ length: 7 }, (_, i) => i + 8).find(
      (days) => new Date(isoIn(days)).getUTCDay() === 6,
    )!;
  const quote = (startAt: string, endAt: string, promoCode?: string) =>
    ctx
      .http()
      .post('/bookings/quote')
      .set(bearer(renter.accessToken))
      .send({ vehicleId, startAt, endAt, promoCode });

  describe('duplication (12B)', () => {
    it('copie l’annonce en brouillon, sans documents, photos ni immatriculation', async () => {
      const plateNumber = uniquePlate().replace(/\s/g, '');
      const { body } = await send('post', `${mine()}/duplicate`, { plateNumber }).expect(201);
      const source = await get(mine());
      expect(body).toMatchObject({ status: 'DRAFT', plateNumber, brand: source.brand, photos: [] });
      expect(body.pricing.dailyPrice).toBe(35_000);
      expect(body.id).not.toBe(vehicleId);
      await send('post', `${mine()}/duplicate`, { plateNumber }).expect(409);
    });

    it('refuse de copier l’annonce d’un autre', async () => {
      const other = await verifiedOwner(ctx, admin);
      await send('post', `${mine()}/duplicate`, { plateNumber: uniquePlate() }, other).expect(404);
    });
  });

  describe('calendrier (12C)', () => {
    it('répète un blocage, saute les semaines prises, puis retire la série', async () => {
      await send('post', `${mine()}/blocks`, { startAt: isoIn(17), endAt: isoIn(18) }).expect(201);
      const { body } = await send('post', `${mine()}/blocks`, {
        startAt: isoIn(10),
        endAt: isoIn(11),
        repeat: { everyWeeks: 1, until: day(24) },
      }).expect(201);
      expect(body.created).toHaveLength(2);
      expect(body.skipped).toEqual([{ startAt: isoIn(17), endAt: isoIn(18) }]);
      expect(await blocks()).toHaveLength(3);
      await send('delete', `${mine()}/blocks/${body.created[0].id as string}?series=true`).expect(
        204,
      );
      expect(await blocks()).toHaveLength(1);
    });

    it('importe un calendrier et remplace l’import précédent', async () => {
      const stamp = (iso: string) => iso.replace(/[-:]|\.\d{3}/g, '');
      const ics = (from: number) =>
        Buffer.from(
          `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:${stamp(isoIn(from))}\r\nDTEND:${stamp(isoIn(from + 1))}\r\nSUMMARY:Usage familial\r\nEND:VEVENT\r\nEND:VCALENDAR`,
        );
      const upload = (content: Buffer) =>
        ctx
          .http()
          .post(`${mine()}/calendar/import`)
          .set(bearer(owner.accessToken))
          .attach('file', content, 'agenda.ics');
      await upload(ics(5)).expect(200);
      const { body } = await upload(ics(8)).expect(200);
      expect(body.created).toHaveLength(1);
      expect(await blocks()).toEqual([
        expect.objectContaining({ startAt: isoIn(8), note: 'Usage familial' }),
      ]);
      await upload(Buffer.from('bonjour')).expect(400);
      expect(await blocks()).toHaveLength(1);
    });

    it('partage un lien secret, muet sur le locataire, que l’on peut couper', async () => {
      await confirmedBooking(
        ctx,
        { renter, owner, admin },
        { vehicleId, startAt: inHours(ctx, 72), endAt: inHours(ctx, 96) },
        { signContract: false },
      );
      const { body } = await send('post', `${mine()}/calendar/feed`).expect(201);
      const path = new URL(body.url as string).pathname;
      const { text } = await ctx.http().get(path).expect(200);
      expect(text).toContain('SUMMARY:Réservé');
      expect(text).not.toContain('WC-');
      await send('delete', `${mine()}/calendar/feed`).expect(204);
      await ctx.http().get(path).expect(404);
    });

    it('montre tout le parc sur une période', async () => {
      await send('post', `${mine()}/blocks`, { startAt: isoIn(5), endAt: isoIn(6) }).expect(201);
      const fleet = await get(`/me/owner/calendar?from=${day(0)}&to=${day(30)}`);
      expect(fleet).toEqual([
        expect.objectContaining({
          vehicleId,
          entries: [expect.objectContaining({ type: 'BLOCKED' })],
        }),
      ]);
    });
  });

  describe('réservations (12D)', () => {
    it('filtre par véhicule, par texte et par retard', async () => {
      const second = await bookableVehicle(ctx, owner, admin);
      const { body: booking } = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 72),
        endAt: inHours(ctx, 96),
      }).expect(201);
      const total = async (query: string) => (await get(`/me/bookings?${query}`)).total as number;
      expect(await total(`vehicleId=${vehicleId}`)).toBe(1);
      expect(await total(`vehicleId=${second}`)).toBe(0);
      expect(await total(`q=${booking.reference as string}`)).toBe(1);
      expect(await total('q=toyo')).toBe(1);
      expect(await total('q=introuvable')).toBe(0);
      expect(await total('late=true')).toBe(0);
    });
  });

  describe('tarifs (12E)', () => {
    it('facture le week-end à son prix, jusque dans la réservation', async () => {
      await setPricing(ctx, owner, vehicleId, { dailyPrice: 35_000, weekendPrice: 45_000 }).expect(
        200,
      );
      const start = saturday();
      const { body } = await quote(isoIn(start), isoIn(start + 3)).expect(200);
      expect(body.price.rentalAmount).toBe(45_000 * 2 + 35_000);
    });

    it('applique une remise de réservation anticipée et respecte le préavis', async () => {
      await setPricing(ctx, owner, vehicleId, {
        dailyPrice: 40_000,
        minNoticeHours: 48,
        automaticDiscounts: { earlyBird: { days: 30, percent: 10 } },
      }).expect(200);
      const { body } = await quote(isoIn(40), isoIn(41)).expect(200);
      expect(body.price.rentalAmount).toBe(36_000);
      const { body: refused } = await quote(inHours(ctx, 24), inHours(ctx, 48)).expect(422);
      expect(refused.code).toBe('BOOKING_NOTICE_TOO_SHORT');
    });

    it('limite un code promo à ses utilisations et le rend si la demande n’aboutit pas', async () => {
      const code = { code: 'noel25', discountPercent: 20, startDate: day(0), endDate: day(60) };
      await send('post', '/me/promo-codes', { ...code, maxUses: 1 }).expect(201);
      await send('post', '/me/promo-codes', code).expect(409);
      const book = (from: number) =>
        requestBooking(ctx, renter, {
          vehicleId,
          startAt: inHours(ctx, from),
          endAt: inHours(ctx, from + 24),
          promoCode: 'NOEL25',
        });
      const { body: first } = await book(72).expect(201);
      expect(first.price.rentalAmount).toBe(28_000);
      expect(first.quote.promoCode).toEqual({ code: 'NOEL25', percent: 20 });
      const { body: refused } = await book(120).expect(422);
      expect(refused.code).toBe('PROMO_CODE_INVALID');
      await act(ctx, owner, first.id as string, 'refuse', { reason: 'DATES_NOT_SUITABLE' }).expect(
        200,
      );
      await book(120).expect(201);
      expect(await get('/me/promo-codes')).toEqual([expect.objectContaining({ uses: 1 })]);
    });

    it('réserve le code aux véhicules de son propriétaire', async () => {
      const other = await verifiedOwner(ctx, admin);
      const code = { code: 'AUTRE10', discountPercent: 10, startDate: day(0), endDate: day(60) };
      await send('post', '/me/promo-codes', code, other).expect(201);
      await quote(isoIn(5), isoIn(6), 'AUTRE10').expect(422);
    });
  });

  describe('entretiens (12I)', () => {
    it('rappelle une échéance une seule fois, puis repart après l’entretien', async () => {
      const { body: plan } = await send('post', `${mine()}/service-plans`, {
        label: 'Vidange',
        everyMonths: 6,
        lastDoneOn: day(-170),
      }).expect(201);
      expect(plan.state).toBe('SOON');
      const tasks = ctx.app.get(PeriodicTasks);
      await tasks.runAll();
      await tasks.runAll();
      expect((await lastNotificationOf(ctx, owner.id, 'VEHICLE_SERVICE_DUE')).body).toContain(
        'Vidange',
      );
      const [{ count }] = await ctx.dataSource.query(
        `SELECT COUNT(*)::int AS count FROM notifications WHERE template = 'VEHICLE_SERVICE_DUE'`,
      );
      expect(count).toBe(1);
      const { body: done } = await send(
        'post',
        `${mine()}/service-plans/${plan.id as string}/done`,
        { doneOn: day(0), mileageKm: 60_000 },
      ).expect(200);
      expect(done.state).toBe('OK');
    });

    it('enregistre coût et facture d’une intervention', async () => {
      const { body: event } = await send('post', `${mine()}/maintenances`, {
        type: 'PREVENTIVE_MAINTENANCE',
        startAt: isoIn(3),
        endAt: isoIn(4),
      }).expect(201);
      const path = `${mine()}/maintenances/${event.id as string}`;
      await send('put', `${path}/costs`, { cost: 45_000, provider: 'Garage du Port' }).expect(200);
      const upload = (content: Buffer) =>
        ctx
          .http()
          .post(`${path}/invoice`)
          .set(bearer(owner.accessToken))
          .attach('file', content, 'facture.pdf');
      await upload(PDF).expect(204);
      await upload(Buffer.from('texte')).expect(400);
      const [listed] = await get(`${mine()}/maintenances`);
      expect(listed).toMatchObject({ cost: 45_000, provider: 'Garage du Port', hasInvoice: true });
      await ctx.http().get(`${path}/invoice`).set(bearer(owner.accessToken)).expect(200);
      const other = await verifiedOwner(ctx, admin);
      await ctx.http().get(`${path}/invoice`).set(bearer(other.accessToken)).expect(404);
    });
  });

  it('résume les avis reçus (12H)', async () => {
    const summary = await get('/me/owner/reviews/summary');
    expect(summary).toMatchObject({ count: 0, trustIndex: null, evolution: [], terms: [] });
  });
});
