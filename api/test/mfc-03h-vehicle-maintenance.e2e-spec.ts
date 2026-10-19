import { VehicleBookings } from '../src/modules/vehicles/vehicle-bookings.port';
import { registerAccount, RegisteredAccount } from './support/accounts';
import { FakeBookings } from './support/fake-bookings';
import { staff, subjects } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, historyActions, isoIn, publishedVehicle, verifiedOwner } from './support/vehicles';

describe('MFC-03H Maintenance, indisponibilités et incidents', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let vehicleId: string;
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
    vehicleId = await publishedVehicle(ctx, owner, admin);
  });
  afterAll(() => ctx.app.close());

  const create = (body: Record<string, unknown>, actor = owner, base = '/me/vehicles') =>
    ctx.http().post(`${base}/${vehicleId}/maintenances`).set(asUser(actor)).send(body);

  const action = (
    maintenanceId: string,
    verb: string,
    body: object = {},
    actor = owner,
    base = '/me/vehicles',
  ) =>
    ctx
      .http()
      .post(`${base}/${vehicleId}/maintenances/${maintenanceId}/${verb}`)
      .set(asUser(actor))
      .send(body);

  const quote = (fromDay: number, toDay: number) =>
    ctx
      .http()
      .get(`/vehicles/${vehicleId}/quote`)
      .query({ startAt: isoIn(fromDay), endAt: isoIn(toDay) })
      .expect(200);

  describe('critères d’acceptation', () => {
    it('une maintenance bloque automatiquement les créneaux concernés', async () => {
      const { body } = await create({
        type: 'PREVENTIVE_MAINTENANCE',
        startAt: isoIn(5),
        endAt: isoIn(7),
        description: 'Vidange',
      }).expect(201);
      expect(body).toMatchObject({ status: 'PLANNED', critical: false, impactedBookingIds: [] });
      expect((await quote(6, 8)).body).toMatchObject({
        available: false,
        unavailableReasons: ['MAINTENANCE'],
      });
      expect((await quote(8, 9)).body.available).toBe(true);
    });

    it('les locataires impactés sont notifiés', async () => {
      const renter = await registerAccount(ctx);
      fake.add(vehicleId, renter.id, new Date(isoIn(3)), new Date(isoIn(6)));
      const { body } = await create({ type: 'BREAKDOWN', startAt: isoIn(0, 0) }).expect(201);
      expect(body).toMatchObject({ status: 'IMMOBILIZED', impactedBookingIds: ['booking-1'] });
      expect(subjects(ctx, renter)).toContain('Votre réservation est impactée');
    });

    it('le véhicule redevient réservable après clôture', async () => {
      const { body } = await create({ type: 'BREAKDOWN', startAt: isoIn(0, 0) }).expect(201);
      expect((await quote(2, 3)).body.available).toBe(false);
      await action(body.id, 'resolve', { resolution: 'Batterie remplacée.' }).expect(200);
      expect((await quote(2, 3)).body.available).toBe(false);
      const { body: closed } = await action(body.id, 'close').expect(200);
      expect(closed.status).toBe('CLOSED');
      expect((await quote(2, 3)).body.available).toBe(true);
    });

    it('chaque intervention est historisée', async () => {
      const { body } = await create({
        type: 'CORRECTIVE_MAINTENANCE',
        startAt: isoIn(0, 0),
        endAt: isoIn(2),
      }).expect(201);
      await ctx
        .http()
        .patch(`/me/vehicles/${vehicleId}/maintenances/${body.id}`)
        .set(asUser(owner))
        .send({ endAt: isoIn(4) })
        .expect(200);
      await action(body.id, 'resolve', { resolution: 'Plaquettes changées.' }).expect(200);
      await action(body.id, 'close').expect(200);
      expect(await historyActions(ctx, owner, vehicleId)).toEqual(
        expect.arrayContaining([
          'MAINTENANCE_CREATED',
          'MAINTENANCE_EXTENDED',
          'MAINTENANCE_RESOLVED',
          'MAINTENANCE_CLOSED',
        ]),
      );
    });
  });

  describe('cas d’erreur (MFC-03H §8)', () => {
    it('refuse une maintenance programmée qui chevauche une réservation', async () => {
      fake.add(vehicleId, owner.id, new Date(isoIn(3)), new Date(isoIn(6)));
      const { body } = await create({
        type: 'PREVENTIVE_MAINTENANCE',
        startAt: isoIn(5),
        endAt: isoIn(7),
      }).expect(409);
      expect(body.code).toBe('CALENDAR_BOOKING_CONFLICT');
    });

    it('refuse une date de fin incohérente', async () => {
      const { body } = await create({
        type: 'PREVENTIVE_MAINTENANCE',
        startAt: isoIn(7),
        endAt: isoIn(5),
      }).expect(422);
      expect(body.code).toBe('PERIOD_INVALID');
    });

    it('refuse une clôture sans résolution', async () => {
      const { body } = await create({ type: 'BREAKDOWN', startAt: isoIn(0, 0) }).expect(201);
      expect((await action(body.id, 'close').expect(409)).body.code).toBe(
        'MAINTENANCE_NOT_RESOLVED',
      );
    });

    it('refuse toute modification d’un incident clôturé', async () => {
      const { body } = await create({ type: 'BREAKDOWN', startAt: isoIn(0, 0) }).expect(201);
      await action(body.id, 'resolve', { resolution: 'Réparé.' }).expect(200);
      await action(body.id, 'close').expect(200);
      const { body: error } = await ctx
        .http()
        .patch(`/me/vehicles/${vehicleId}/maintenances/${body.id}`)
        .set(asUser(owner))
        .send({ endAt: isoIn(10) })
        .expect(409);
      expect(error.code).toBe('MAINTENANCE_CLOSED');
    });

    it('refuse de raccourcir une immobilisation par prolongation', async () => {
      const { body } = await create({
        type: 'BREAKDOWN',
        startAt: isoIn(0, 0),
        endAt: isoIn(5),
      }).expect(201);
      const { body: error } = await ctx
        .http()
        .patch(`/me/vehicles/${vehicleId}/maintenances/${body.id}`)
        .set(asUser(owner))
        .send({ endAt: isoIn(3) })
        .expect(422);
      expect(error.code).toBe('MAINTENANCE_EXTENSION_INVALID');
    });
  });

  describe('événements critiques et permissions (MFC-03H §6, §9)', () => {
    it('un accident ne se clôture qu’avec l’administration', async () => {
      const { body } = await create({ type: 'ACCIDENT', startAt: isoIn(0, 0) }).expect(201);
      expect(body.critical).toBe(true);
      await action(body.id, 'resolve', { resolution: 'Carrosserie réparée.' }).expect(200);
      expect((await action(body.id, 'close').expect(403)).body.code).toBe(
        'MAINTENANCE_ADMIN_REQUIRED',
      );
      await action(body.id, 'close', {}, admin, '/admin/vehicles').expect(200);
      expect(subjects(ctx, owner)).toContain('Véhicule de nouveau disponible');
    });

    it('seule l’administration force une immobilisation', async () => {
      const forced = { type: 'ADMINISTRATIVE_IMMOBILISATION', startAt: isoIn(0, 0) };
      expect((await create(forced).expect(403)).body.code).toBe('MAINTENANCE_TYPE_RESERVED');
      const support = await staff(ctx, 'SUPPORT');
      await create(forced, support, '/admin/vehicles').expect(403);
      const { body } = await create(forced, admin, '/admin/vehicles').expect(201);
      expect(body.status).toBe('IMMOBILIZED');
      expect(subjects(ctx, owner)).toContain('Incident déclaré sur votre véhicule');
    });

    it('le support déclare un incident', async () => {
      const support = await staff(ctx, 'SUPPORT');
      await create({ type: 'BREAKDOWN', startAt: isoIn(0, 0) }, support, '/admin/vehicles').expect(
        201,
      );
      const { body } = await ctx
        .http()
        .get(`/me/vehicles/${vehicleId}/maintenances`)
        .set(asUser(owner))
        .expect(200);
      expect(body).toEqual([expect.objectContaining({ type: 'BREAKDOWN', status: 'IMMOBILIZED' })]);
    });

    it('un autre propriétaire ne voit pas les interventions', async () => {
      const other = await verifiedOwner(ctx, admin);
      await ctx.http().get(`/me/vehicles/${vehicleId}/maintenances`).set(asUser(other)).expect(404);
    });
  });
});
