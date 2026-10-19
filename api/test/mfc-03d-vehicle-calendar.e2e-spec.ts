import { VehicleBookings } from '../src/modules/vehicles/vehicle-bookings.port';
import { FakeBookings } from './support/fake-bookings';
import { RegisteredAccount } from './support/accounts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  asUser,
  createVehicle,
  historyActions,
  isoIn,
  publishedVehicle,
  verifiedOwner,
} from './support/vehicles';

describe('MFC-03D Disponibilités, calendrier et blocages', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  const fake = new FakeBookings();

  beforeAll(async () => {
    ctx = await createTestApp((builder) =>
      builder.overrideProvider(VehicleBookings).useValue(fake),
    );
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    fake.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
  });
  afterAll(() => ctx.app.close());

  const block = (vehicleId: string, startAt: string, endAt: string) =>
    ctx
      .http()
      .post(`/me/vehicles/${vehicleId}/blocks`)
      .set(asUser(owner))
      .send({ startAt, endAt, note: 'Usage personnel' });

  const calendar = (vehicleId: string) =>
    ctx
      .http()
      .get(`/me/vehicles/${vehicleId}/calendar`)
      .query({ from: isoIn(0, 0), to: isoIn(60, 0) })
      .set(asUser(owner))
      .expect(200);

  const book = (vehicleId: string, fromDay: number, toDay: number) =>
    fake.add(vehicleId, owner.id, new Date(isoIn(fromDay)), new Date(isoIn(toDay)));

  describe('blocages', () => {
    it('crée un blocage, visible dans le calendrier et historisé', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await block(id, isoIn(5), isoIn(8)).expect(201);
      expect(body).toMatchObject({ startAt: isoIn(5), endAt: isoIn(8), note: 'Usage personnel' });
      const { body: view } = await calendar(id);
      expect(view.entries).toEqual([
        expect.objectContaining({ type: 'BLOCKED', id: body.id, startAt: isoIn(5) }),
      ]);
      expect(await historyActions(ctx, owner, id)).toContain('BLOCK_CREATED');
    });

    it('lève un blocage', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await block(id, isoIn(5), isoIn(8)).expect(201);
      await ctx
        .http()
        .delete(`/me/vehicles/${id}/blocks/${body.id}`)
        .set(asUser(owner))
        .expect(204);
      expect((await calendar(id)).body.entries).toEqual([]);
      expect(await historyActions(ctx, owner, id)).toContain('BLOCK_REMOVED');
    });

    it('refuse une fin antérieure au début', async () => {
      const { id } = await createVehicle(ctx, owner);
      expect((await block(id, isoIn(8), isoIn(5)).expect(422)).body.code).toBe('PERIOD_INVALID');
    });

    it('refuse une période passée', async () => {
      const { id } = await createVehicle(ctx, owner);
      expect((await block(id, isoIn(-5), isoIn(-3)).expect(422)).body.code).toBe('PERIOD_IN_PAST');
    });

    it('refuse un blocage qui chevauche un autre blocage', async () => {
      const { id } = await createVehicle(ctx, owner);
      await block(id, isoIn(5), isoIn(8)).expect(201);
      expect((await block(id, isoIn(7), isoIn(10)).expect(409)).body.code).toBe(
        'CALENDAR_CONFLICT',
      );
      await block(id, isoIn(8), isoIn(10)).expect(201);
    });
  });

  describe('critères d’acceptation', () => {
    it('une réservation confirmée bloque automatiquement le véhicule', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      book(id, 10, 13);
      const { body: view } = await calendar(id);
      expect(view.entries).toEqual([
        expect.objectContaining({ type: 'RESERVED', id: 'booking-1' }),
      ]);
      const quote = await ctx
        .http()
        .get(`/vehicles/${id}/quote`)
        .query({ startAt: isoIn(12), endAt: isoIn(15) })
        .expect(200);
      expect(quote.body).toMatchObject({ available: false, unavailableReasons: ['BOOKED'] });
    });

    it('un propriétaire ne peut pas créer un blocage en conflit avec une réservation active', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      book(id, 10, 13);
      const { body } = await block(id, isoIn(12), isoIn(14)).expect(409);
      expect(body).toMatchObject({
        code: 'CALENDAR_BOOKING_CONFLICT',
        details: { bookingIds: ['booking-1'] },
      });
    });

    it('les modifications du calendrier sont visibles immédiatement par les locataires', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await block(id, isoIn(5), isoIn(8)).expect(201);
      const { body } = await ctx
        .http()
        .get(`/vehicles/${id}/availability`)
        .query({ from: isoIn(0, 0), to: isoIn(30, 0) })
        .expect(200);
      expect(body).toMatchObject({
        bookable: true,
        unavailable: [{ startAt: isoIn(5), endAt: isoIn(8) }],
      });
      expect(body.unavailable[0]).not.toHaveProperty('note');
    });

    it('les statuts sont synchronisés : un véhicule suspendu n’est pas réservable', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await ctx
        .http()
        .post(`/admin/vehicles/${id}/suspend`)
        .set(asUser(admin))
        .send({ reason: 'CONFIRMED_REPORT', message: 'Signalement en cours d’examen.' })
        .expect(200);
      const { body } = await calendar(id);
      expect(body.unavailableReasons).toEqual(['VEHICLE_SUSPENDED']);
      await ctx
        .http()
        .get(`/vehicles/${id}/availability`)
        .query({ from: isoIn(0, 0), to: isoIn(30, 0) })
        .expect(404);
    });
  });

  it('borne la fenêtre de consultation', async () => {
    const { id } = await createVehicle(ctx, owner);
    const { body } = await ctx
      .http()
      .get(`/me/vehicles/${id}/calendar`)
      .query({ from: isoIn(0, 0), to: isoIn(400, 0) })
      .set(asUser(owner))
      .expect(422);
    expect(body.code).toBe('CALENDAR_RANGE_TOO_LONG');
  });
});
