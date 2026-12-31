import type { Response } from 'supertest';
import { PeriodicTasks } from '../src/common/jobs/periodic-tasks';
import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  DAY,
  inHours,
  readyRenter,
  requestBooking,
} from './support/bookings';
import { staff } from './support/kyc';
import { lastNotificationOf } from './support/notifications';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

describe('MFC-12 Tableau de bord propriétaire', () => {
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

  const get = async (path: string, status = 200, who = owner): Promise<Response['body']> =>
    (await ctx.http().get(path).set(bearer(who.accessToken)).expect(status)).body;
  const post = (path: string, body: object = {}, who = owner) =>
    ctx.http().post(path).set(bearer(who.accessToken)).send(body);
  const put = (path: string, body: object) =>
    ctx.http().put(path).set(bearer(owner.accessToken)).send(body);
  const localDay = (offset = 0) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Porto-Novo' }).format(
      new Date(ctx.clock.now().getTime() + offset * DAY),
    );
  const paid = () =>
    confirmedBooking(
      ctx,
      { renter, owner, admin },
      { vehicleId, startAt: inHours(ctx, 72), endAt: inHours(ctx, 120) },
      { signContract: false },
    );
  const month = () => `from=${localDay(-10)}&to=${localDay(10)}`;

  describe('vue d’ensemble (12A)', () => {
    it('réunit argent, parc, demandes et prochaines remises', async () => {
      const booking = await paid();
      await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 240),
        endAt: inHours(ctx, 264),
      }).expect(201);
      const dashboard = await get('/me/owner/dashboard');
      // 2 jours à 35 000 FCFA, commission de 25 %.
      expect(dashboard.revenue.month).toMatchObject({ gross: 70_000, commission: 17_500 });
      expect(dashboard.revenue.total.net + dashboard.revenue.total.fees).toBe(52_500);
      expect(dashboard.bookings).toMatchObject({ pending: 1, confirmed: 1, inProgress: 0 });
      expect(dashboard.nextDeparture).toMatchObject({
        bookingId: booking.id,
        vehicle: { id: vehicleId },
      });
      expect(dashboard.fleet).toMatchObject({ total: 1, available: 1, rented: 0 });
      expect(dashboard.openDisputes).toBe(0);
      expect(dashboard.alerts).toEqual(
        expect.arrayContaining([expect.objectContaining({ type: 'PAYOUT_ACCOUNT_MISSING' })]),
      );
    });

    it('est réservé aux propriétaires et ne montre que leurs données', async () => {
      await paid();
      await get('/me/owner/dashboard', 403, renter);
      const other = await verifiedOwner(ctx, admin);
      const dashboard = await get('/me/owner/dashboard', 200, other);
      expect(dashboard.revenue.total.gross).toBe(0);
      expect(dashboard.nextDeparture).toBeNull();
    });

    it('retient la disposition choisie et l’objectif du mois', async () => {
      await put('/me/owner/dashboard/preferences', {
        monthlyRevenueGoal: 105_000,
        views: [{ name: 'Argent', widgets: [{ key: 'GOAL', visible: true, size: 'LARGE' }] }],
      }).expect(200);
      const preferences = await get('/me/owner/dashboard/preferences');
      expect(preferences.views[0].widgets[0]).toMatchObject({ key: 'GOAL', size: 'LARGE' });
      await put('/me/owner/dashboard/preferences', {
        monthlyRevenueGoal: 1,
        views: [{ name: 'X', widgets: [{ key: 'INCONNU', visible: true, size: 'LARGE' }] }],
      }).expect(400);

      await paid();
      const { goal } = await get('/me/owner/dashboard');
      expect(goal).toMatchObject({ amount: 105_000 });
      expect(goal.percent).toBeGreaterThanOrEqual(49);
    });

    it('retrouve un véhicule, une réservation ou un locataire', async () => {
      const booking = await paid();
      const byReference = await get(`/me/owner/search?q=${booking.reference as string}`);
      expect(byReference.bookings).toEqual([expect.objectContaining({ id: booking.id })]);
      const byBrand = await get('/me/owner/search?q=toyo');
      expect(byBrand.vehicles).toEqual([expect.objectContaining({ id: vehicleId })]);
      const other = await verifiedOwner(ctx, admin);
      const hidden = await get(`/me/owner/search?q=${booking.reference as string}`, 200, other);
      expect(hidden).toEqual({ vehicles: [], bookings: [] });
    });
  });

  describe('statistiques (12G)', () => {
    it('calcule la période, la compare et détaille chaque véhicule', async () => {
      await paid();
      const refused = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 240),
        endAt: inHours(ctx, 264),
      }).expect(201);
      await act(ctx, owner, refused.body.id as string, 'refuse', {
        reason: 'DATES_NOT_SUITABLE',
      }).expect(200);
      const stats = await get(`/me/owner/statistics?${month()}`);
      expect(stats.revenue).toMatchObject({ gross: 70_000, evolutionPercent: null });
      expect(stats.revenue.series.unit).toBe('DAY');
      expect(stats.occupancy.rentedDays).toBe(2);
      expect(stats.acceptance).toMatchObject({ accepted: 1, refused: 1, percent: 50 });
      expect(stats.vehicles).toEqual([
        expect.objectContaining({ vehicleId, rentals: 1, gross: 70_000 }),
      ]);
    });

    it('filtre par véhicule et refuse celui d’un autre', async () => {
      const other = await verifiedOwner(ctx, admin);
      const foreign = await bookableVehicle(ctx, other, admin);
      await get(`/me/owner/statistics?${month()}&vehicleId=${foreign}`, 404);
      await get(`/me/owner/statistics?from=${localDay()}&to=${localDay(-1)}`, 400);
      await get(`/me/owner/statistics?from=2020-01-01&to=${localDay()}`, 400);
    });
  });

  describe('conseils et prévisions (12O)', () => {
    it('propose, applique avec accord, puis garde la trace', async () => {
      const advice = await get('/me/owner/advice');
      const promotion = advice.items.find(
        (item: { type: string }) => item.type === 'FILL_IDLE_PERIOD',
      );
      expect(promotion.explanation).toContain('30');
      expect(await get(`/me/vehicles/${vehicleId}/price-rules`)).toEqual([]);

      await post(`/me/owner/advice/${promotion.key as string}/decision`, { apply: true }).expect(
        200,
      );
      expect(await get(`/me/vehicles/${vehicleId}/price-rules`)).toEqual([
        expect.objectContaining({ kind: 'PROMOTION', discountPercent: 10 }),
      ]);
      await post(`/me/owner/advice/${promotion.key as string}/decision`, { apply: true }).expect(
        409,
      );
      expect(await get('/me/owner/advice/history')).toEqual([
        expect.objectContaining({ key: promotion.key, applied: true }),
      ]);
    });

    it('ne repropose pas un conseil ignoré avant un mois', async () => {
      const keysOf = async () => {
        const { items } = await get('/me/owner/advice');
        return (items as { key: string }[]).map(({ key }) => key);
      };
      const [first] = await keysOf();
      await post(`/me/owner/advice/${first}/decision`, { apply: false }).expect(200);
      expect(await keysOf()).not.toContain(first);
      ctx.clock.advance(31 * DAY);
      expect(await keysOf()).toContain(first);
    });

    it('prévoit au moins le revenu déjà acquis', async () => {
      await paid();
      const forecast = await get('/me/owner/forecast?days=30');
      expect(forecast.securedDays).toBe(2);
      expect(forecast.securedNet).toBe(52_500);
      expect(forecast.expectedNet).toBeGreaterThanOrEqual(forecast.securedNet);
    });

    it('simule un prix sans rien changer', async () => {
      const { body } = await post('/me/owner/simulations', {
        vehicleId,
        dailyPrice: 30_000,
        occupancyPercent: 50,
      }).expect(200);
      expect(body.scenario).toMatchObject({ rentedDays: 15, gross: 450_000, net: 337_500 });
      expect((await get(`/me/vehicles/${vehicleId}`)).pricing.dailyPrice).toBe(35_000);
    });
  });

  describe('rapports (12N)', () => {
    const create = (body: object) =>
      post('/me/owner/reports', { from: localDay(-10), to: localDay(10), ...body });
    const download = (id: string, who = owner) =>
      ctx.http().get(`/me/owner/reports/${id}/file`).set(bearer(who.accessToken)).buffer();

    it.each(['CSV', 'XLSX', 'PDF', 'JSON'])('prépare les revenus en %s', async (format) => {
      await paid();
      const { body } = await create({ type: 'FINANCIAL', format }).expect(201);
      expect(body).toMatchObject({ type: 'FINANCIAL', format, rowCount: 1 });
      const file = await download(body.id as string).expect(200);
      expect(file.headers['content-disposition']).toContain('attachment');
      if (format === 'CSV') expect(file.text).toContain('70000');
    });

    it.each(['BOOKINGS', 'PERFORMANCE', 'COMPLIANCE', 'MAINTENANCE', 'REVIEWS', 'INCIDENTS'])(
      'prépare le rapport %s',
      async (type) => {
        await paid();
        const { body } = await create({ type, format: 'JSON' }).expect(201);
        await download(body.id as string).expect(200);
      },
    );

    it('garde le fichier privé, puis le retire à l’échéance', async () => {
      const { body } = await create({ type: 'BOOKINGS', format: 'CSV' }).expect(201);
      const other = await verifiedOwner(ctx, admin);
      await download(body.id as string, other).expect(404);
      ctx.clock.advance(31 * DAY);
      await download(body.id as string).expect(410);
      await ctx.app.get(PeriodicTasks).runAll();
      const [report] = await get('/me/owner/reports');
      expect(report).toMatchObject({ id: body.id, available: false });
    });

    it('prépare seul un rapport programmé et prévient le propriétaire', async () => {
      await post('/me/owner/report-schedules', {
        type: 'FINANCIAL',
        format: 'PDF',
        frequency: 'WEEKLY',
      }).expect(201);
      const tasks = ctx.app.get(PeriodicTasks);
      await tasks.runAll();
      expect(await get('/me/owner/reports')).toEqual([]);
      ctx.clock.advance(7 * DAY);
      await tasks.runAll();
      await tasks.runAll();
      expect(await get('/me/owner/reports')).toHaveLength(1);
      expect(await lastNotificationOf(ctx, owner.id, 'OWNER_REPORT_READY')).toBeTruthy();

      const [schedule] = await get('/me/owner/report-schedules');
      const remove = (who: RegisteredAccount) =>
        ctx
          .http()
          .delete(`/me/owner/report-schedules/${schedule.id as string}`)
          .set(bearer(who.accessToken));
      await remove(await verifiedOwner(ctx, admin)).expect(404);
      await remove(owner).expect(204);
      expect(await get('/me/owner/report-schedules')).toEqual([]);
    });

    it('refuse un compte sans véhicule à louer', async () => {
      const stranger = await registerAccount(ctx);
      await post('/me/owner/reports', { type: 'BOOKINGS', format: 'CSV' }, stranger).expect(403);
    });
  });
});
