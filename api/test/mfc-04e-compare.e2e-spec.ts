import { randomUUID } from 'node:crypto';
import { RegisteredAccount } from './support/accounts';
import { staff } from './support/kyc';
import { COTONOU } from './support/search';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, isoIn, publishedVehicle, setPricing, verifiedOwner } from './support/vehicles';

interface CompareItem {
  id: string;
  listed: boolean;
  bookable: boolean;
  unavailableReasons?: string[];
  quote?: { totalAmount: number; days: number } | null;
  distanceKm?: number | null;
  vehicle: { id: string; brand: string; category: string } | null;
}

describe('MFC-04E Comparaison des véhicules', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let sedan: string;
  let suv: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    sedan = await publishedVehicle(ctx, owner, admin);
    suv = await publishedVehicle(ctx, owner, admin, {
      model: 'RAV4',
      category: 'SUV',
      latitude: 6.37,
      longitude: 2.4,
    });
    await setPricing(ctx, owner, suv, { dailyPrice: 45_000 }).expect(200);
  });
  afterAll(() => ctx.app.close());

  const period = { startAt: isoIn(3), endAt: isoIn(6) };
  const compare = (ids: string[], query: Record<string, unknown> = {}) =>
    ctx
      .http()
      .get('/search/compare')
      .query({ ids: ids.join(','), ...query });
  const item = (items: CompareItem[], id: string) => items.find((entry) => entry.id === id)!;

  it('critère : les prix tiennent compte des dates sélectionnées', async () => {
    const { body } = await compare([sedan, suv], period).expect(200);
    expect(body.period).toMatchObject({ days: 3 });
    for (const id of [sedan, suv]) {
      const { body: quote } = await ctx
        .http()
        .get(`/vehicles/${id}/quote`)
        .query(period)
        .expect(200);
      expect(item(body.items, id)).toMatchObject({
        listed: true,
        bookable: true,
        quote: { totalAmount: quote.totalAmount, days: 3 },
      });
    }
  });

  it('critère : le comparatif affiche les différences et les données des fiches', async () => {
    const { body } = await compare([sedan, suv], { ...period, ...COTONOU }).expect(200);
    expect(body.differences).toEqual(
      expect.arrayContaining(['dailyPrice', 'totalAmount', 'model', 'category', 'distanceKm']),
    );
    expect(body.differences).not.toContain('brand');
    const { body: fiche } = await ctx.http().get(`/vehicles/${suv}`).expect(200);
    expect(item(body.items, suv).vehicle).toEqual(fiche);
    expect(item(body.items, sedan).distanceKm).toBe(0);
    expect(item(body.items, suv).distanceKm).toBeGreaterThan(2);
  });

  it('garde l’ordre choisi par l’utilisateur', async () => {
    const { body } = await compare([suv, sedan]).expect(200);
    expect(body.items.map((entry: CompareItem) => entry.id)).toEqual([suv, sedan]);
  });

  describe('véhicules indisponibles', () => {
    it('restent comparables mais sont identifiés comme non réservables', async () => {
      await ctx
        .http()
        .post(`/me/vehicles/${suv}/blocks`)
        .set(asUser(owner))
        .send({ startAt: isoIn(4), endAt: isoIn(5) })
        .expect(201);
      const { body } = await compare([sedan, suv], period).expect(200);
      expect(item(body.items, suv)).toMatchObject({
        listed: true,
        bookable: false,
        unavailableReasons: ['BLOCKED'],
        quote: { days: 3 },
      });
    });

    it('une durée non louable rend le véhicule non réservable sans bloquer le comparatif', async () => {
      await setPricing(ctx, owner, suv, { dailyPrice: 45_000, minRentalDays: 7 }).expect(200);
      const { body } = await compare([sedan, suv], period).expect(200);
      expect(item(body.items, suv)).toMatchObject({
        bookable: false,
        quote: null,
        unavailableReasons: ['RENTAL_DURATION_OUT_OF_RANGE'],
      });
      expect(item(body.items, sedan).bookable).toBe(true);
    });

    it('un véhicule retiré du catalogue reste listé, sans données', async () => {
      await ctx.http().post(`/me/vehicles/${suv}/archive`).set(asUser(owner)).expect(200);
      const missing = randomUUID();
      const { body } = await compare([sedan, suv, missing]).expect(200);
      expect(item(body.items, suv)).toEqual({
        id: suv,
        listed: false,
        bookable: false,
        vehicle: null,
      });
      expect(item(body.items, missing)).toMatchObject({ listed: false, vehicle: null });
      expect(body.differences).toEqual([]);
    });
  });

  describe('limites', () => {
    it('limite atteinte au-delà du maximum configurable (4 par défaut)', async () => {
      const ids = [sedan, suv, randomUUID(), randomUUID(), randomUUID()];
      const { body } = await compare(ids).expect(422);
      expect(body).toMatchObject({ code: 'COMPARE_LIMIT_REACHED', details: { max: 4 } });
    });

    it('il faut au moins deux véhicules distincts', async () => {
      const { body } = await compare([sedan, sedan]).expect(422);
      expect(body.code).toBe('COMPARE_COUNT_INVALID');
    });

    it('dates incohérentes refusées', async () => {
      const { body } = await compare([sedan, suv], { startAt: isoIn(6), endAt: isoIn(3) }).expect(
        422,
      );
      expect(body.code).toBe('PERIOD_INVALID');
    });
  });
});
