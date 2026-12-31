import { TrackerProvider } from '../src/modules/trackers/tracker-provider';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  bookableVehicle,
  confirmedBooking,
  DAY,
  handover,
  inHours,
  readyRenter,
  requestBooking,
} from './support/bookings';
import { staff } from './support/kyc';
import { lastNotificationOf } from './support/notifications';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

const POSITION = { latitude: 6.36, longitude: 2.42, recordedAt: '2027-01-01T00:00:00.000Z' };

describe('WF-38 Traceur GPS', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;

  beforeAll(async () => {
    ctx = await createTestApp((builder) =>
      builder
        .overrideProvider(TrackerProvider)
        .useValue({ locate: () => Promise.resolve(POSITION) }),
    );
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

  const tracker = (method: 'get' | 'post' | 'put' | 'delete', path = '') =>
    ctx.http()[method](`/me/vehicles/${vehicleId}/tracker${path}`).set(bearer(owner.accessToken));
  const asAdmin = (method: 'put' | 'post', path = '') =>
    ctx
      .http()
      [method](`/admin/vehicles/${vehicleId}/tracker${path}`)
      .set(bearer(admin.accessToken));

  const activate = async () => {
    await tracker('post').send({ acceptTrackerTerms: true }).expect(201);
    await tracker('put').send({ active: true }).expect(409);
    await asAdmin('put').send({ deviceId: 'GPS-0042' }).expect(204);
    await tracker('put').send({ active: true }).expect(200);
  };
  const period = () => ({ vehicleId, startAt: inHours(ctx, 72), endAt: inHours(ctx, 96) });

  it('demande, pose, activation, puis retrait', async () => {
    await tracker('post').send({}).expect(400);
    await activate();
    const { body } = await tracker('get').expect(200);
    expect(body.status).toBe('ACTIVE');
    expect(JSON.stringify(body)).not.toContain('GPS-0042');
    await tracker('delete').expect(204);
    await tracker('get', '/position').expect(404);
  });

  it('le signale au locataire et exige son accord pour réserver', async () => {
    await activate();
    const { body: quote } = await ctx.http().post('/bookings/quote').send(period()).expect(200);
    expect(quote.trackerActive).toBe(true);
    const { body: refused } = await requestBooking(ctx, renter, period()).expect(422);
    expect(refused.code).toBe('TRACKER_CONSENT_REQUIRED');
    await requestBooking(ctx, renter, { ...period(), trackerConsent: true }).expect(201);
  });

  it('n’ouvre la position qu’en cas de retard, la journalise et prévient le locataire', async () => {
    await activate();
    await tracker('get', '/position').expect(200);
    const booking = await confirmedBooking(
      ctx,
      { renter, owner, admin },
      { ...period(), trackerConsent: true },
    );
    ctx.clock.advance(3 * DAY);
    await handover(ctx, 'check-in', { renter, owner }, booking.id as string, {
      mileageKm: 60_000,
      fuelLevelPercent: 100,
    });
    const { body: refused } = await tracker('get', '/position').expect(409);
    expect(refused.code).toBe('TRACKER_RENTAL_IN_PROGRESS');
    ctx.clock.advance(2 * DAY);
    const { body } = await tracker('get', '/position').expect(200);
    expect(body).toEqual({ purpose: 'LATE_RETURN', position: POSITION });
    await lastNotificationOf(ctx, renter.id, 'TRACKER_CONSULTED');
    const { body: detail } = await ctx
      .http()
      .get(`/bookings/${booking.id as string}`)
      .set(bearer(renter.accessToken))
      .expect(200);
    expect(detail.trackerConsentAt).toEqual(expect.any(String));
    const { body: seen } = await ctx
      .http()
      .get(`/bookings/${booking.id as string}/tracker`)
      .set(bearer(renter.accessToken))
      .expect(200);
    expect(seen.accesses).toEqual([expect.objectContaining({ purpose: 'LATE_RETURN' })]);
  });

  it('demande un motif à l’équipe', async () => {
    await activate();
    await asAdmin('post', '/position').send({ reason: 'vol' }).expect(400);
    await asAdmin('post', '/position').send({ reason: 'Vol déclaré à la police' }).expect(200);
    const rows = await ctx.dataSource.query(`SELECT staff, reason FROM tracker_accesses`);
    expect(rows).toEqual([{ staff: true, reason: 'Vol déclaré à la police' }]);
  });
});
