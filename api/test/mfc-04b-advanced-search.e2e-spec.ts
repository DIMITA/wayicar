import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import { staff } from './support/kyc';
import { COTONOU, search, searchIds, setColumns } from './support/search';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, publishedVehicle, setPricing, verifiedOwner } from './support/vehicles';

describe('MFC-04B Recherche avancée et filtres', () => {
  let ctx: TestContext;
  let renter: RegisteredAccount;
  /** corolla : berline ; tucson, rav4 : SUV ; alto : citadine. */
  const ids = { corolla: '', tucson: '', alto: '', rav4: '' };

  beforeAll(async () => {
    ctx = await createTestApp();
    await resetDatabase(ctx.dataSource);
    const admin = await staff(ctx, 'ADMIN');
    const owner = await verifiedOwner(ctx, admin);
    renter = await registerAccount(ctx);
    const seed = async (
      overrides: Record<string, unknown>,
      pricing: Record<string, unknown>,
      equipment: string[],
      columns: Record<string, unknown>,
    ) => {
      const id = await publishedVehicle(ctx, owner, admin, overrides);
      await setPricing(ctx, owner, id, pricing).expect(200);
      await ctx
        .http()
        .put(`/me/vehicles/${id}/features`)
        .set(asUser(owner))
        .send({ equipment, options: [] })
        .expect(200);
      await setColumns(ctx, id, columns);
      return id;
    };
    ids.corolla = await seed(
      { latitude: 6.35, longitude: 2.38 },
      { dailyPrice: 35_000 },
      ['AIR_CONDITIONING', 'GPS'],
      { publishedAt: '2026-01-01T00:00:00Z' },
    );
    ids.tucson = await seed(
      {
        brand: 'Hyundai',
        model: 'Tucson',
        category: 'SUV',
        transmission: 'MANUAL',
        energy: 'DIESEL',
        seats: 7,
        instantBooking: true,
        latitude: 6.37,
        longitude: 2.4,
      },
      { dailyPrice: 50_000, includedKmPerDay: 200, extraKmPrice: 150 },
      ['AIR_CONDITIONING'],
      { publishedAt: '2026-03-01T00:00:00Z' },
    );
    ids.alto = await seed(
      {
        brand: 'Suzuki',
        model: 'Alto',
        category: 'ECONOMY',
        transmission: 'MANUAL',
        seats: 4,
        latitude: 6.4,
        longitude: 2.42,
      },
      { dailyPrice: 15_000, includedKmPerDay: 100, extraKmPrice: 100 },
      [],
      { publishedAt: '2026-02-01T00:00:00Z', ratingAverage: 4.8, ratingCount: 5 },
    );
    ids.rav4 = await seed(
      {
        model: 'RAV4',
        category: 'SUV',
        energy: 'HYBRID',
        latitude: 6.36,
        longitude: 2.39,
      },
      { dailyPrice: 45_000 },
      ['GPS'],
      { ratingAverage: 4.2, ratingCount: 12 },
    );
  }, 60_000);
  afterAll(() => ctx.app.close());

  const find = (query: Record<string, unknown>) => searchIds(ctx, { ...COTONOU, ...query });
  const sorted = (values: string[]) => [...values].sort();

  describe('critère : les filtres réduisent correctement les résultats', () => {
    it.each([
      ['prix minimum et maximum', { minPrice: 20_000, maxPrice: 45_000 }, ['corolla', 'rav4']],
      ['catégorie', { categories: 'SUV' }, ['tucson', 'rav4']],
      ['plusieurs catégories', { categories: 'SUV,ECONOMY' }, ['tucson', 'alto', 'rav4']],
      ['marque, sans tenir compte de la casse', { brand: 'toyota' }, ['corolla', 'rav4']],
      ['marque et modèle', { brand: 'Toyota', model: 'rav4' }, ['rav4']],
      ['transmission', { transmissions: 'MANUAL' }, ['tucson', 'alto']],
      ['carburant', { energies: 'DIESEL,HYBRID' }, ['tucson', 'rav4']],
      ['nombre de places', { minSeats: 6 }, ['tucson']],
      [
        'kilométrage inclus (illimité compris)',
        { minIncludedKmPerDay: 150 },
        ['corolla', 'tucson', 'rav4'],
      ],
      ['note moyenne', { minRating: 4.5 }, ['alto']],
      ['nombre d’avis', { minReviews: 10 }, ['rav4']],
      ['équipements (tous exigés)', { equipment: 'AIR_CONDITIONING,GPS' }, ['corolla']],
      ['réservation instantanée', { instantBooking: true }, ['tucson']],
      ['distance', { radiusKm: 3 }, ['corolla', 'rav4']],
    ])('%s', async (_, query, expected) => {
      expect(sorted(await find(query))).toEqual(
        sorted(expected.map((key) => ids[key as keyof typeof ids])),
      );
    });

    it('tous les filtres se combinent', async () => {
      expect(
        await find({ categories: 'SUV', transmissions: 'AUTOMATIC', maxPrice: 48_000 }),
      ).toEqual([ids.rav4]);
    });

    it('critère : le système gère l’absence de résultat', async () => {
      const { body } = await search(ctx, { ...COTONOU, categories: 'VAN' }).expect(200);
      expect(body).toMatchObject({ total: 0, results: [] });
    });
  });

  describe('critère : le tri modifie l’ordre des annonces conformément au critère choisi', () => {
    it.each([
      ['prix croissant', 'PRICE_ASC', ['alto', 'corolla', 'rav4', 'tucson']],
      ['prix décroissant', 'PRICE_DESC', ['tucson', 'rav4', 'corolla', 'alto']],
      ['distance', 'DISTANCE', ['corolla', 'rav4', 'tucson', 'alto']],
      ['nouveautés', 'NEWEST', ['rav4', 'tucson', 'alto', 'corolla']],
    ])('%s', async (_, sort, expected) => {
      expect(await find({ sort })).toEqual(expected.map((key) => ids[key as keyof typeof ids]));
    });

    it('note : les mieux notés d’abord, les annonces sans avis ensuite', async () => {
      const order = await find({ sort: 'RATING' });
      expect(order.slice(0, 2)).toEqual([ids.alto, ids.rav4]);
    });

    it('pertinence par défaut : proximité, note, réservation instantanée, nouveauté', async () => {
      const order = await find({});
      expect(order.slice(0, 2)).toEqual([ids.rav4, ids.alto]);
    });

    it('le tri s’applique uniquement aux résultats filtrés', async () => {
      expect(await find({ categories: 'SUV', sort: 'PRICE_ASC' })).toEqual([ids.rav4, ids.tucson]);
    });

    it('le tri par distance exige une position', async () => {
      const { body } = await search(ctx, { city: 'Cotonou', sort: 'DISTANCE' }).expect(422);
      expect(body.code).toBe('SEARCH_SORT_REQUIRES_POSITION');
    });
  });

  describe('cas d’erreur', () => {
    it('valeurs de prix incohérentes', async () => {
      const { body } = await search(ctx, { ...COTONOU, minPrice: 50_000, maxPrice: 10_000 }).expect(
        422,
      );
      expect(body.code).toBe('PRICE_RANGE_INVALID');
    });

    it('filtre indisponible : valeur hors catalogue ou filtre non proposé', async () => {
      const { body } = await search(ctx, { ...COTONOU, categories: 'TANK' }).expect(422);
      expect(body).toMatchObject({
        code: 'SEARCH_FILTER_UNAVAILABLE',
        details: { filter: 'categories', unknown: ['TANK'] },
      });
      await search(ctx, { ...COTONOU, freeCancellation: true }).expect(400);
    });
  });

  describe('nombre de résultats par filtre', () => {
    it('chaque compteur applique les autres filtres, pas le sien', async () => {
      const { body } = await ctx
        .http()
        .get('/search/vehicles/facets')
        .query({ ...COTONOU, categories: 'SUV' })
        .expect(200);
      expect(body).toEqual({
        categories: { ECONOMY: 1, SEDAN: 1, SUV: 2 },
        energies: { DIESEL: 1, HYBRID: 1 },
        transmissions: { AUTOMATIC: 1, MANUAL: 1 },
        instantBooking: { true: 1, false: 1 },
      });
    });
  });

  describe('critère : les filtres sauvegardés sont restaurés à la prochaine connexion', () => {
    it('sauvegarde, restaure après reconnexion puis supprime', async () => {
      const criteria = {
        city: 'Cotonou',
        categories: ['SUV'],
        maxPrice: 48_000,
        sort: 'PRICE_ASC',
      };
      const { body: saved } = await ctx
        .http()
        .post('/me/saved-searches')
        .set(asUser(renter))
        .send({ name: 'SUV pas chers', criteria })
        .expect(201);
      expect(saved).toMatchObject({ name: 'SUV pas chers', criteria });

      const { body: session } = await ctx
        .http()
        .post('/auth/login')
        .send({ identifier: renter.phone, password: renter.password })
        .expect(200);
      const { body: restored } = await ctx
        .http()
        .get('/me/saved-searches')
        .set(bearer(session.accessToken))
        .expect(200);
      expect(restored).toEqual([saved]);
      expect(await searchIds(ctx, restored[0].criteria)).toEqual([ids.rav4]);

      await ctx.http().delete(`/me/saved-searches/${saved.id}`).set(asUser(renter)).expect(204);
      await ctx.http().delete(`/me/saved-searches/${saved.id}`).set(asUser(renter)).expect(404);
    });

    it('refuse des critères incohérents et exige une connexion', async () => {
      const { body } = await ctx
        .http()
        .post('/me/saved-searches')
        .set(asUser(renter))
        .send({ name: 'Incohérent', criteria: { city: 'Cotonou', minPrice: 9, maxPrice: 1 } })
        .expect(422);
      expect(body.code).toBe('PRICE_RANGE_INVALID');
      await ctx
        .http()
        .post('/me/saved-searches')
        .send({ name: 'Visiteur', criteria: { city: 'Cotonou' } })
        .expect(401);
    });
  });
});
