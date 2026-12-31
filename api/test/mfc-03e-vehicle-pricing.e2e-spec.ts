import { RegisteredAccount } from './support/accounts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  asUser,
  createVehicle,
  historyActions,
  isoIn,
  publishedVehicle,
  setPricing,
  verifiedOwner,
} from './support/vehicles';

const localDay = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

describe('MFC-03E Tarification et règles de prix', () => {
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

  const rule = (vehicleId: string, body: Record<string, unknown>) =>
    ctx.http().post(`/me/vehicles/${vehicleId}/price-rules`).set(asUser(owner)).send(body);

  const publicQuote = (vehicleId: string, query: Record<string, string>) =>
    ctx.http().get(`/vehicles/${vehicleId}/quote`).query(query);

  describe('tarif de base', () => {
    it('enregistre le prix journalier, les réductions longue durée et le kilométrage inclus', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await setPricing(ctx, owner, id, {
        dailyPrice: 35_000,
        weeklyDiscountPercent: 10,
        monthlyDiscountPercent: 20,
        includedKmPerDay: 200,
        extraKmPrice: 150,
      }).expect(200);
      expect(body.pricing).toEqual({
        currency: 'XOF',
        dailyPrice: 35_000,
        halfDayPrice: null,
        delivery: null,
        weekendPrice: null,
        automaticDiscounts: null,
        minNoticeHours: 0,
        weeklyDiscountPercent: 10,
        monthlyDiscountPercent: 20,
        minRentalDays: 1,
        maxRentalDays: null,
        includedKmPerDay: 200,
        extraKmPrice: 150,
        depositAmount: 0,
        cancellationPolicy: null,
      });
      expect(await historyActions(ctx, owner, id)).toContain('PRICING_UPDATED');
    });

    it('enregistre la caution et la politique d’annulation du véhicule (D-001, MFC-05D §4)', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await setPricing(ctx, owner, id, {
        dailyPrice: 35_000,
        depositAmount: 100_000,
        cancellationPolicy: 'STRICT',
      }).expect(200);
      expect(body.pricing).toMatchObject({ depositAmount: 100_000, cancellationPolicy: 'STRICT' });
      const kept = await setPricing(ctx, owner, id, { dailyPrice: 40_000 }).expect(200);
      expect(kept.body.pricing).toMatchObject({
        depositAmount: 100_000,
        cancellationPolicy: 'STRICT',
      });
    });

    it('refuse une caution hors des bornes, avec un montant lisible', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await setPricing(ctx, owner, id, {
        dailyPrice: 35_000,
        depositAmount: 2_000_000,
      }).expect(422);
      expect(body.code).toBe('DEPOSIT_OUT_OF_RANGE');
      expect(body.message).toBe(
        'La caution doit être comprise entre 5 000 FCFA et 1 000 000 FCFA.',
      );
    });

    it('refuse une politique d’annulation inconnue', async () => {
      const { id } = await createVehicle(ctx, owner);
      await setPricing(ctx, owner, id, { dailyPrice: 35_000, cancellationPolicy: 'NONE' }).expect(
        400,
      );
    });

    it('refuse un prix hors des bornes, avec un montant lisible', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await setPricing(ctx, owner, id, { dailyPrice: 1_000 }).expect(422);
      expect(body.code).toBe('PRICE_OUT_OF_RANGE');
      expect(body.message).toBe(
        'Le prix journalier doit être compris entre 5 000 FCFA et 500 000 FCFA.',
      );
    });

    it('refuse un prix décimal', async () => {
      const { id } = await createVehicle(ctx, owner);
      await setPricing(ctx, owner, id, { dailyPrice: 35_000.5 }).expect(400);
    });

    it('refuse une réduction au-delà du plafond', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await setPricing(ctx, owner, id, {
        dailyPrice: 35_000,
        monthlyDiscountPercent: 70,
      }).expect(422);
      expect(body.code).toBe('DISCOUNT_OUT_OF_RANGE');
    });

    it('exige le prix du kilomètre supplémentaire quand le kilométrage est limité', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await setPricing(ctx, owner, id, {
        dailyPrice: 35_000,
        includedKmPerDay: 200,
      }).expect(422);
      expect(body.code).toBe('PRICING_INCONSISTENT');
    });
  });

  describe('critères d’acceptation', () => {
    it('le prix affiché correspond aux règles actives', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await setPricing(ctx, owner, id, { dailyPrice: 35_000, weeklyDiscountPercent: 10 }).expect(
        200,
      );
      await rule(id, {
        kind: 'SEASONAL',
        label: 'Fêtes',
        startDate: localDay(10),
        endDate: localDay(11),
        dailyPrice: 45_000,
      }).expect(201);
      await rule(id, {
        kind: 'PROMOTION',
        startDate: localDay(14),
        endDate: localDay(20),
        discountPercent: 10,
      }).expect(201);

      const { body } = await publicQuote(id, { startAt: isoIn(10), endAt: isoIn(17) }).expect(200);
      expect(body.days).toBe(7);
      expect(body.dayLines.map((line: { price: number }) => line.price)).toEqual([
        45_000, 45_000, 35_000, 35_000, 35_000, 35_000, 35_000,
      ]);
      expect(body).toMatchObject({
        currency: 'XOF',
        baseAmount: 265_000,
        promotionDiscount: 10_500,
        longDurationDiscountPercent: 10,
        longDurationDiscount: 25_450,
        totalAmount: 229_050,
        available: true,
      });
    });

    it('les frais et options sont détaillés avant paiement', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await ctx
        .http()
        .put(`/me/vehicles/${id}/features`)
        .set(asUser(owner))
        .send({
          equipment: ['AIR_CONDITIONING'],
          options: [{ code: 'CHILD_SEAT', price: 2_000, unit: 'PER_DAY' }],
        })
        .expect(200);
      const { body } = await publicQuote(id, {
        startAt: isoIn(10),
        endAt: isoIn(12),
        options: 'CHILD_SEAT',
      }).expect(200);
      expect(body.options).toEqual([
        { code: 'CHILD_SEAT', unit: 'PER_DAY', unitPrice: 2_000, quantity: 2, amount: 4_000 },
      ]);
      expect(body.totalAmount).toBe(74_000);
    });

    it('les conflits tarifaires sont détectés', async () => {
      const { id } = await createVehicle(ctx, owner);
      await rule(id, {
        kind: 'PROMOTION',
        startDate: localDay(10),
        endDate: localDay(20),
        discountPercent: 10,
      }).expect(201);
      const { body } = await rule(id, {
        kind: 'PROMOTION',
        startDate: localDay(15),
        endDate: localDay(25),
        discountPercent: 15,
      }).expect(409);
      expect(body.code).toBe('PRICE_RULE_CONFLICT');
    });

    it.todo('les réservations confirmées conservent leur prix (montant figé par MFC-05)');
  });

  describe('règles tarifaires', () => {
    it('liste les règles avec leur statut et permet de les supprimer', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body: created } = await rule(id, {
        kind: 'SEASONAL',
        startDate: localDay(-1),
        endDate: localDay(5),
        dailyPrice: 40_000,
      }).expect(201);
      expect(created.status).toBe('ACTIVE');
      await ctx
        .http()
        .delete(`/me/vehicles/${id}/price-rules/${created.id}`)
        .set(asUser(owner))
        .expect(204);
      const { body } = await ctx
        .http()
        .get(`/me/vehicles/${id}/price-rules`)
        .set(asUser(owner))
        .expect(200);
      expect(body).toEqual([]);
    });

    it('refuse des dates de validité incohérentes', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await rule(id, {
        kind: 'PROMOTION',
        startDate: localDay(20),
        endDate: localDay(10),
        discountPercent: 10,
      }).expect(422);
      expect(body.code).toBe('PRICE_RULE_DATES_INVALID');
    });

    it('l’administration force la désactivation d’une règle', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const { body: promo } = await rule(id, {
        kind: 'PROMOTION',
        startDate: localDay(0),
        endDate: localDay(30),
        discountPercent: 30,
      }).expect(201);
      const { body } = await ctx
        .http()
        .post(`/admin/vehicles/price-rules/${promo.id}/suspend`)
        .set(asUser(admin))
        .expect(200);
      expect(body.status).toBe('SUSPENDED');
      const { body: rules } = await ctx
        .http()
        .get(`/admin/vehicles/${id}/price-rules`)
        .set(asUser(admin))
        .expect(200);
      expect(rules).toEqual([expect.objectContaining({ id: promo.id, status: 'SUSPENDED' })]);
      const quote = await publicQuote(id, { startAt: isoIn(2), endAt: isoIn(3) }).expect(200);
      expect(quote.body.promotionDiscount).toBe(0);
    });
  });

  describe('simulation', () => {
    it('le propriétaire simule le prix d’un brouillon ; le public ne voit que les annonces publiées', async () => {
      const { id } = await createVehicle(ctx, owner);
      await setPricing(ctx, owner, id).expect(200);
      const { body } = await ctx
        .http()
        .get(`/me/vehicles/${id}/quote`)
        .query({ startAt: isoIn(3), endAt: isoIn(5) })
        .set(asUser(owner))
        .expect(200);
      expect(body).toMatchObject({
        totalAmount: 70_000,
        available: false,
        unavailableReasons: expect.arrayContaining(['VEHICLE_NOT_PUBLISHED']),
      });
      await publicQuote(id, { startAt: isoIn(3), endAt: isoIn(5) }).expect(404);
    });

    it('refuse une durée hors des limites du propriétaire', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await setPricing(ctx, owner, id, { dailyPrice: 35_000, minRentalDays: 3 }).expect(200);
      const { body } = await publicQuote(id, { startAt: isoIn(3), endAt: isoIn(4) }).expect(422);
      expect(body).toMatchObject({
        code: 'RENTAL_DURATION_OUT_OF_RANGE',
        message: 'Ce véhicule se loue au minimum 3 jour(s).',
      });
    });

    it('refuse une option non proposée', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const { body } = await publicQuote(id, {
        startAt: isoIn(3),
        endAt: isoIn(4),
        options: 'ROOF_RACK',
      }).expect(422);
      expect(body.code).toBe('OPTION_NOT_OFFERED');
    });
  });
});
