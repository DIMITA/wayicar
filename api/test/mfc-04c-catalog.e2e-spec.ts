import { RegisteredAccount, registerAccount } from './support/accounts';
import { staff } from './support/kyc';
import { COTONOU, search, SearchBody, searchIds, setColumns } from './support/search';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, isoIn, publishedVehicle, verifiedOwner } from './support/vehicles';

const day = (offset: number) => isoIn(offset).slice(0, 10);

describe('MFC-04C Catalogue des véhicules', () => {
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

  const catalog = async (query: Record<string, unknown> = {}, account?: RegisteredAccount) =>
    (await search(ctx, { ...COTONOU, ...query }, account).expect(200)).body as SearchBody;

  it('critère : les informations sont cohérentes avec la fiche véhicule', async () => {
    const id = await publishedVehicle(ctx, owner, admin, { instantBooking: true });
    await setColumns(ctx, id, { ratingAverage: 4.6, ratingCount: 9 });
    const [card] = (await catalog()).results;
    const { body: detail } = await ctx.http().get(`/vehicles/${id}`).expect(200);

    expect(card).toMatchObject({
      id,
      brand: detail.brand,
      model: detail.model,
      year: detail.year,
      category: detail.category,
      transmission: detail.transmission,
      energy: detail.energy,
      seats: detail.seats,
      equipment: detail.equipment,
      mainPhotoUrl: detail.mainPhotoUrl,
      instantBooking: true,
      includedKmPerDay: detail.pricing.includedKmPerDay,
      pricing: { currency: 'XOF', dailyPrice: detail.pricing.dailyPrice, period: null },
      location: { countryCode: 'BJ', city: 'Cotonou', locationLabel: 'Fidjrossè' },
      rating: { average: 4.6, count: 9 },
      distanceKm: 0,
    });
    expect(detail.rating).toEqual({ average: 4.6, count: 9 });
    expect(card.mainPhotoUrl).toMatch(/^http/);
  });

  describe('badges attribués automatiquement', () => {
    it('Nouveau et Instantané', async () => {
      await publishedVehicle(ctx, owner, admin, { instantBooking: true });
      expect((await catalog()).results[0].badges).toEqual(['NEW', 'INSTANT_BOOKING']);
    });

    it('Promotion, si une promotion couvre la période recherchée', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await setColumns(ctx, id, { publishedAt: '2025-01-01T00:00:00Z' });
      await ctx
        .http()
        .post(`/me/vehicles/${id}/price-rules`)
        .set(asUser(owner))
        .send({ kind: 'PROMOTION', startDate: day(10), endDate: day(12), discountPercent: 20 })
        .expect(201);

      expect((await catalog()).results[0].badges).toEqual([]);
      const promoted = await catalog({ startAt: isoIn(10), endAt: isoIn(13) });
      expect(promoted.results[0].badges).toEqual(['PROMOTION']);
      expect(promoted.results[0].pricing.period!.totalAmount).toBeLessThan(3 * 35_000);
    });
  });

  describe('pagination et chargement progressif', () => {
    it('pagine les résultats et donne le total', async () => {
      const created = [
        await publishedVehicle(ctx, owner, admin),
        await publishedVehicle(ctx, owner, admin),
        await publishedVehicle(ctx, owner, admin),
      ];
      const first = await catalog({ sort: 'NEWEST', pageSize: 2 });
      const second = await catalog({ sort: 'NEWEST', pageSize: 2, page: 2 });
      const third = await catalog({ sort: 'NEWEST', pageSize: 2, page: 3 });

      expect(first).toMatchObject({ page: 1, pageSize: 2, total: 3 });
      expect(second).toMatchObject({ page: 2, total: 3 });
      expect(third).toMatchObject({ page: 3, total: 3, results: [] });
      expect([...first.results, ...second.results].map((card) => card.id).sort()).toEqual(
        created.sort(),
      );
    });

    it('plafonne la taille de page et refuse une page trop lointaine', async () => {
      expect((await catalog({ pageSize: 500 })).pageSize).toBe(50);
      const { body } = await search(ctx, { ...COTONOU, page: 100, pageSize: 50 }).expect(422);
      expect(body.code).toBe('SEARCH_PAGE_TOO_FAR');
    });
  });

  it('critère : une annonce suspendue ou archivée disparaît immédiatement du catalogue', async () => {
    const suspended = await publishedVehicle(ctx, owner, admin);
    const archived = await publishedVehicle(ctx, owner, admin);
    expect((await searchIds(ctx, COTONOU)).sort()).toEqual([suspended, archived].sort());

    await ctx
      .http()
      .post(`/admin/vehicles/${suspended}/suspend`)
      .set(asUser(admin))
      .send({ reason: 'MISLEADING_INFORMATION', message: 'Photos trompeuses.' })
      .expect(200);
    await ctx.http().post(`/me/vehicles/${archived}/archive`).set(asUser(owner)).expect(200);
    expect(await searchIds(ctx, COTONOU)).toEqual([]);
  });

  it('affiche les favoris de l’utilisateur connecté', async () => {
    const liked = await publishedVehicle(ctx, owner, admin);
    const other = await publishedVehicle(ctx, owner, admin);
    const renter = await registerAccount(ctx);
    await ctx.http().put(`/me/favorites/${liked}`).set(asUser(renter)).expect(200);

    const flags = Object.fromEntries(
      (await catalog({}, renter)).results.map((card) => [card.id, card.favorite]),
    );
    expect(flags).toEqual({ [liked]: true, [other]: false });
    expect((await catalog()).results.every((card) => card.favorite === null)).toBe(true);
  });
});
