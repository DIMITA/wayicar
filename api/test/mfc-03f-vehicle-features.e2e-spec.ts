import { RegisteredAccount } from './support/accounts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  asUser,
  completeVehicle,
  createVehicle,
  historyActions,
  isoIn,
  publishedVehicle,
  submit,
  verifiedOwner,
} from './support/vehicles';

describe('MFC-03F Équipements, options et caractéristiques', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
  });
  afterAll(() => ctx.app.close());

  const features = (vehicleId: string, body: Record<string, unknown>) =>
    ctx.http().put(`/me/vehicles/${vehicleId}/features`).set(asUser(owner)).send(body);

  it('publie le catalogue configurable des caractéristiques, équipements et options', async () => {
    const { body } = await ctx.http().get('/vehicles/catalog').expect(200);
    expect(body.equipment.COMFORT).toContain('AIR_CONDITIONING');
    expect(body.options.ACCESSORY).toContain('CHILD_SEAT');
    expect(body.limits).toMatchObject({
      minPhotos: 5,
      maxPhotos: 20,
      halfDayMaxHours: 6,
      maxDeliveryRadiusKm: 50,
      maxDeliveryFee: 50_000,
    });
    expect(body.maintenanceTypes).not.toContain('ADMINISTRATIVE_IMMOBILISATION');
  });

  describe('critères d’acceptation', () => {
    it('les équipements sélectionnés apparaissent sur la fiche véhicule', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await features(id, {
        equipment: ['AIR_CONDITIONING', 'BLUETOOTH', 'ABS'],
        options: [{ code: 'CHILD_SEAT', price: 2_000, unit: 'PER_DAY' }],
      }).expect(200);
      const { body } = await ctx.http().get(`/vehicles/${id}`).expect(200);
      expect(body.equipment).toEqual(['AIR_CONDITIONING', 'BLUETOOTH', 'ABS']);
      expect(body.options).toEqual([{ code: 'CHILD_SEAT', price: 2_000, unit: 'PER_DAY' }]);
      expect(body).toMatchObject({ energy: 'PETROL', transmission: 'AUTOMATIC', seats: 5 });
    });

    it('les options payantes sont intégrées au calcul tarifaire', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await features(id, {
        equipment: [],
        options: [{ code: 'PREMIUM_CLEANING', price: 5_000, unit: 'PER_RENTAL' }],
      }).expect(200);
      const { body } = await ctx
        .http()
        .get(`/vehicles/${id}/quote`)
        .query({ startAt: isoIn(3), endAt: isoIn(5), options: 'PREMIUM_CLEANING' })
        .expect(200);
      expect(body).toMatchObject({ optionsAmount: 5_000, totalAmount: 75_000 });
    });

    it('les champs obligatoires sont contrôlés avant publication', async () => {
      const id = await completeVehicle(ctx, owner);
      await ctx
        .http()
        .patch(`/me/vehicles/${id}`)
        .set(asUser(owner))
        .send({ transmission: null, seats: null })
        .expect(200);
      const { body } = await submit(ctx, owner, id).expect(422);
      expect(body.details.missingFields).toEqual(['transmission', 'seats']);
    });

    it.todo('les filtres de recherche exploitent les caractéristiques (MFC-04)');
  });

  describe('cas d’erreur (MFC-03F §8)', () => {
    it('refuse une option payante sans tarif', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await features(id, {
        equipment: [],
        options: [{ code: 'CHILD_SEAT', unit: 'PER_DAY' }],
      }).expect(400);
      expect(body.message).toContain('tarif');
    });

    it('refuse un équipement ou une option hors catalogue', async () => {
      const { id } = await createVehicle(ctx, owner);
      expect(
        (await features(id, { equipment: ['JACUZZI'], options: [] }).expect(422)).body,
      ).toMatchObject({ code: 'EQUIPMENT_UNKNOWN', details: { codes: ['JACUZZI'] } });
      expect(
        (
          await features(id, {
            equipment: [],
            options: [{ code: 'DELIVERY', price: 5_000, unit: 'PER_RENTAL' }],
          }).expect(422)
        ).body.code,
      ).toBe('OPTION_UNKNOWN');
    });

    it('refuse une option proposée deux fois', async () => {
      const { id } = await createVehicle(ctx, owner);
      const option = { code: 'CHILD_SEAT', price: 2_000, unit: 'PER_DAY' };
      expect(
        (await features(id, { equipment: [], options: [option, option] }).expect(422)).body.code,
      ).toBe('OPTION_DUPLICATE');
    });

    it('refuse une valeur hors limites', async () => {
      const { id } = await createVehicle(ctx, owner);
      await ctx
        .http()
        .patch(`/me/vehicles/${id}`)
        .set(asUser(owner))
        .send({ doors: 12 })
        .expect(400);
    });

    it('refuse des caractéristiques électriques incohérentes', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await ctx
        .http()
        .patch(`/me/vehicles/${id}`)
        .set(asUser(owner))
        .send({ evChargingKw: 50 })
        .expect(422);
      expect(body.details.issues).toEqual(['EV_FIELDS_ON_THERMAL']);
    });
  });

  it('historise les modifications d’équipements', async () => {
    const { id } = await createVehicle(ctx, owner);
    await features(id, { equipment: ['GPS'], options: [] }).expect(200);
    const { body } = await ctx
      .http()
      .get(`/me/vehicles/${id}/history`)
      .set(asUser(owner))
      .expect(200);
    const entry = body.find((e: { action: string }) => e.action === 'FEATURES_UPDATED');
    expect(entry.details.changes.equipment).toEqual({ from: [], to: ['GPS'] });
    expect(await historyActions(ctx, owner, id)).toContain('FEATURES_UPDATED');
  });
});
