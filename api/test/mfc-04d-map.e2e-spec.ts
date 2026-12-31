import { RegisteredAccount } from './support/accounts';
import { staff } from './support/kyc';
import { COTONOU, search, SearchBody } from './support/search';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, completeVehicle, publishedVehicle, verifiedOwner } from './support/vehicles';

/** Position exacte hors de la grille publique (0,001°, 100 m au plus). */
const EXACT = { latitude: 6.35447, longitude: 2.38447 };
const COTONOU_AREA = { minLatitude: 6.3, minLongitude: 2.3, maxLatitude: 6.42, maxLongitude: 2.45 };
const PORTO_NOVO_AREA = {
  minLatitude: 6.45,
  minLongitude: 2.55,
  maxLatitude: 6.55,
  maxLongitude: 2.7,
};

interface MapBody {
  total: number;
  truncated: boolean;
  points: { id: string; latitude: number; longitude: number; dailyPrice: number }[];
}

describe('MFC-04D Carte et géolocalisation', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
  });
  afterAll(() => ctx.app.close());

  const map = async (query: Record<string, unknown>) =>
    (await ctx.http().get('/search/vehicles/map').query(query).expect(200)).body as MapBody;

  it('critère : la carte affiche uniquement les véhicules disponibles, prix sur le marqueur', async () => {
    const online = await publishedVehicle(ctx, owner, admin);
    await completeVehicle(ctx, owner);
    const body = await map(COTONOU_AREA);
    expect(body).toEqual({
      total: 1,
      truncated: false,
      points: [{ id: online, latitude: 6.35, longitude: 2.38, dailyPrice: 35_000 }],
    });
  });

  it('critère : le déplacement sur la carte met à jour les résultats', async () => {
    const cotonou = await publishedVehicle(ctx, owner, admin);
    const portoNovo = await publishedVehicle(ctx, owner, admin, {
      city: 'Porto-Novo',
      latitude: 6.4969,
      longitude: 2.6289,
    });
    expect((await map(COTONOU_AREA)).points.map((p) => p.id)).toEqual([cotonou]);
    expect((await map(PORTO_NOVO_AREA)).points.map((p) => p.id)).toEqual([portoNovo]);

    const list = (await search(ctx, PORTO_NOVO_AREA).expect(200)).body as SearchBody;
    expect(list.results.map((card) => card.id)).toEqual([portoNovo]);
  });

  it('les véhicules affichés respectent les filtres actifs', async () => {
    await publishedVehicle(ctx, owner, admin);
    const suv = await publishedVehicle(ctx, owner, admin, { category: 'SUV' });
    expect((await map({ ...COTONOU_AREA, categories: 'SUV' })).points.map((p) => p.id)).toEqual([
      suv,
    ]);
  });

  describe('critère : la localisation exacte reste protégée avant réservation', () => {
    it('la carte et la liste ne donnent qu’une position approximative', async () => {
      const id = await publishedVehicle(ctx, owner, admin, EXACT);
      const [point] = (await map(COTONOU_AREA)).points;
      expect(point.latitude).toBeCloseTo(6.354, 6);
      expect(point.longitude).toBeCloseTo(2.384, 6);

      const list = (await search(ctx, COTONOU).expect(200)).body as SearchBody;
      expect(list.results[0].location.approximate).toEqual({
        latitude: point.latitude,
        longitude: point.longitude,
      });
      const { text } = await search(ctx, COTONOU).expect(200);
      expect(text).not.toMatch(/6\.35447|2\.38447/);
      const { text: fiche, body: publicView } = await ctx.http().get(`/vehicles/${id}`).expect(200);
      expect(fiche).not.toMatch(/6\.35447|2\.38447/);
      expect(publicView.location.approximate).toEqual({
        latitude: point.latitude,
        longitude: point.longitude,
      });
    });

    it('distance et rayon portent sur la position approximative (pas de triangulation)', async () => {
      await publishedVehicle(ctx, owner, admin, EXACT);
      const { body } = await search(ctx, {
        ...COTONOU,
        latitude: 6.354,
        longitude: 2.384,
        radiusKm: 0.5,
      }).expect(200);
      expect((body as SearchBody).results[0].distanceKm).toBe(0);
    });
  });

  it('critère : un marqueur ouvre la fiche véhicule', async () => {
    await publishedVehicle(ctx, owner, admin);
    const [point] = (await map(COTONOU_AREA)).points;
    await ctx.http().get(`/vehicles/${point.id}`).expect(200);
  });

  it('recherche autour de ma position, avec la distance estimée', async () => {
    await publishedVehicle(ctx, owner, admin, { latitude: 6.37, longitude: 2.4 });
    const { body } = await search(ctx, { latitude: 6.35, longitude: 2.38 }).expect(200);
    expect((body as SearchBody).results[0].distanceKm).toBeCloseTo(3.1, 0);
  });

  describe('cas d’erreur', () => {
    it('zone invalide ou trop étendue', async () => {
      const inverted = { ...COTONOU_AREA, minLatitude: 6.5 };
      const { body: invalid } = await ctx
        .http()
        .get('/search/vehicles/map')
        .query(inverted)
        .expect(422);
      expect(invalid.code).toBe('MAP_AREA_INVALID');
      const { body: tooLarge } = await ctx
        .http()
        .get('/search/vehicles/map')
        .query({ minLatitude: 4, minLongitude: 0, maxLatitude: 9, maxLongitude: 3 })
        .expect(422);
      expect(tooLarge.code).toBe('MAP_AREA_TOO_LARGE');
    });

    it('localisation refusée : la recherche manuelle par ville reste possible', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      expect((await map({ city: 'Cotonou' })).points.map((p) => p.id)).toEqual([id]);
    });
  });

  it('une annonce suspendue disparaît de la carte', async () => {
    const id = await publishedVehicle(ctx, owner, admin);
    await ctx
      .http()
      .post(`/admin/vehicles/${id}/suspend`)
      .set(asUser(admin))
      .send({ reason: 'TERMS_VIOLATION', message: 'Signalement confirmé.' })
      .expect(200);
    expect((await map(COTONOU_AREA)).points).toEqual([]);
  });
});
