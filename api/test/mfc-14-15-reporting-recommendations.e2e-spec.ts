import type { Response } from 'supertest';
import { PeriodicTasks } from '../src/common/jobs/periodic-tasks';
import { PlatformReport } from '../src/modules/reporting/domain/platform-reports';
import { AuditTrail } from '../src/modules/administration/audit-trail';
import { RegisteredAccount } from './support/accounts';
import { bookableVehicle, confirmedBooking, DAY, inHours, readyRenter } from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { setColumns } from './support/search';
import { asUser, verifiedOwner } from './support/vehicles';

describe('MFC-14 reporting et MFC-15 recommandations', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await ctx.app.get(AuditTrail).flush();
    await resetDatabase(ctx.dataSource);
    admin = await staff(ctx, 'ADMIN');
  });
  afterAll(() => ctx.app.close());

  const get = (path: string, actor = admin) => ctx.http().get(path).set(asUser(actor));
  const day = (offset: number) =>
    new Date(ctx.clock.now().getTime() + offset * DAY).toISOString().slice(0, 10);
  const rental = async (): Promise<Response['body']> => {
    const owner = await verifiedOwner(ctx, admin);
    const renter = await readyRenter(ctx, admin);
    const vehicleId = await bookableVehicle(ctx, owner, admin);
    return confirmedBooking(
      ctx,
      { renter, owner, admin },
      { vehicleId, startAt: inHours(ctx, 48), endAt: inHours(ctx, 96) },
    );
  };
  const period = () => `from=${day(-40)}&to=${day(40)}`;

  it('produit chaque rapport dans chaque format, et inscrit l’export au journal', async () => {
    const booking = await rental();
    for (const code of Object.values(PlatformReport)) {
      await get(`/admin/reports/${code}/export?${period()}`).expect(200);
    }
    const { text } = await get(`/admin/reports/BOOKINGS/export?${period()}`).expect(200);
    expect(text).toContain(booking.reference);
    for (const format of ['XLSX', 'PDF']) {
      const file = await get(`/admin/reports/PAYMENTS/export?${period()}&format=${format}`)
        .buffer(true)
        .expect(200);
      expect(file.headers['content-disposition']).toContain(format.toLowerCase());
    }
    const { body } = await get(`/admin/reports/PAYMENTS/export?${period()}&format=JSON`);
    expect(body.summary.Lignes).toBe(1);
    const { body: none } = await get(
      `/admin/reports/BOOKINGS/export?${period()}&format=JSON&city=Parakou`,
    );
    expect(none.rows).toEqual([]);
    await ctx.app.get(AuditTrail).flush();
    const { body: audit } = await get('/admin/audit?module=reports').expect(200);
    expect(audit.total).toBeGreaterThan(10);
  });

  it('réserve l’argent aux administrateurs et refuse une période impossible', async () => {
    const support = await staff(ctx, 'SUPPORT');
    await get(`/admin/reports/BOOKINGS/export?${period()}`, support).expect(200);
    await get(`/admin/reports/REVENUE/export?${period()}`, support).expect(403);
    await get(`/admin/analytics?${period()}`, support).expect(403);
    await get(`/admin/reports/BOOKINGS/export?from=${day(1)}&to=${day(0)}`).expect(400);
    const { body } = await get('/admin/reports', support).expect(200);
    expect(body.some((report: { financial: boolean }) => report.financial)).toBe(false);
  });

  it('prévient quand un rapport programmé est prêt, une seule fois', async () => {
    await ctx
      .http()
      .post('/admin/reports/schedules')
      .set(asUser(admin))
      .send({ report: 'REVENUE', format: 'PDF', frequency: 'WEEKLY' })
      .expect(201);
    ctx.clock.advance(8 * DAY);
    await ctx.app.get(PeriodicTasks).runAll();
    await ctx.app.get(PeriodicTasks).runAll();
    const rows = await ctx.dataSource.query<unknown[]>(
      `SELECT 1 FROM notifications WHERE template = 'PLATFORM_REPORT_READY'`,
    );
    expect(rows).toHaveLength(1);
  });

  it('calcule les taux, les tendances et les répartitions', async () => {
    await rental();
    const { body } = await get(`/admin/analytics?${period()}`).expect(200);
    expect(body).toMatchObject({
      conversionPercent: 100,
      cancellationPercent: 0,
      retentionPercent: 0,
    });
    expect(body.occupancyPercent).toBeGreaterThan(0);
    expect(body.cities).toHaveLength(1);
    expect(body.months.length).toBeGreaterThanOrEqual(3);
    expect(body.demand[0].requests).toBe(1);
  });

  it('classe les dossiers à traiter avec leur raison', async () => {
    const owner = await verifiedOwner(ctx, admin);
    const id = await bookableVehicle(ctx, owner, admin);
    await setColumns(ctx, id, { status: 'PENDING_REVIEW' });
    const { body } = await get('/admin/priorities').expect(200);
    expect(body).toEqual([expect.objectContaining({ type: 'VEHICLE', id, score: 35 })]);
  });

  it('recommande selon les goûts, explique, et respecte un refus', async () => {
    const owner = await verifiedOwner(ctx, admin);
    const renter = await readyRenter(ctx, admin);
    const liked = await bookableVehicle(ctx, owner, admin);
    const similar = await bookableVehicle(ctx, owner, admin);
    const other = await bookableVehicle(ctx, owner, admin);
    await setColumns(ctx, liked, { category: 'SUV' });
    await setColumns(ctx, similar, { category: 'SUV' });
    await setColumns(ctx, other, { category: 'SEDAN' });
    await ctx.http().put(`/me/favorites/${liked}`).set(asUser(renter));

    const { body } = await get('/me/recommendations', renter).expect(200);
    const reasons = Object.fromEntries(
      body.items.map((item: { vehicle: { id: string }; reason: string }) => [
        item.vehicle.id,
        item.reason,
      ]),
    );
    expect(reasons[similar]).toBe('SIMILAR_TO_YOURS');
    expect(reasons[other]).toMatch(/POPULAR/);
    expect(body.items[0].explanation).toBeTruthy();

    await ctx.http().post(`/me/recommendations/${similar}/dismiss`).set(asUser(renter)).expect(204);
    const { body: after } = await get('/me/recommendations', renter).expect(200);
    expect(JSON.stringify(after)).not.toContain(similar);
    const { body: own } = await get('/me/recommendations', owner).expect(200);
    expect(own.items).toEqual([]);
  });

  it('traduit une phrase en critères acceptés par la recherche', async () => {
    const { body } = await ctx
      .http()
      .get('/search/interpret')
      .query({ q: 'SUV automatique à Cotonou à moins de 40 000' })
      .expect(200);
    expect(body.criteria).toEqual({
      categories: ['SUV'],
      transmissions: ['AUTOMATIC'],
      city: 'Cotonou',
      maxPrice: 40_000,
    });
    await ctx
      .http()
      .get('/search/vehicles')
      .query({ ...body.criteria, categories: 'SUV', transmissions: 'AUTOMATIC' })
      .expect(200);
  });
});
