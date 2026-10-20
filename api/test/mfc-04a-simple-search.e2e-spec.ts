import { BookedVehicles } from '../src/modules/search/booked-vehicles.port';
import { RegisteredAccount, registerAccount } from './support/accounts';
import { staff } from './support/kyc';
import { COTONOU, FakeBookedVehicles, search, SearchBody, searchIds } from './support/search';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  asUser,
  completeVehicle,
  isoIn,
  publishedVehicle,
  setPricing,
  verifiedOwner,
} from './support/vehicles';

const PORTO_NOVO = { latitude: 6.4969, longitude: 2.6289, city: 'Porto-Novo' };

describe('MFC-04A Recherche simple', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  const booked = new FakeBookedVehicles();

  beforeAll(async () => {
    ctx = await createTestApp((builder) =>
      builder.overrideProvider(BookedVehicles).useValue(booked),
    );
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    booked.bookings = [];
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
  });
  afterAll(() => ctx.app.close());

  const period = { startAt: isoIn(3), endAt: isoIn(6) };

  describe('critère : une recherche valide affiche uniquement les véhicules disponibles', () => {
    it('exclut brouillons, annonces suspendues et archivées', async () => {
      const online = await publishedVehicle(ctx, owner, admin);
      await completeVehicle(ctx, owner);
      const suspended = await publishedVehicle(ctx, owner, admin);
      await ctx
        .http()
        .post(`/admin/vehicles/${suspended}/suspend`)
        .set(asUser(admin))
        .send({ reason: 'TERMS_VIOLATION', message: 'Annonce signalée.' })
        .expect(200);
      const archived = await publishedVehicle(ctx, owner, admin);
      await ctx.http().post(`/me/vehicles/${archived}/archive`).set(asUser(owner)).expect(200);

      expect(await searchIds(ctx, COTONOU)).toEqual([online]);
    });

    it('exclut un véhicule bloqué, en maintenance ou réservé sur la période demandée', async () => {
      const [blocked, maintained, reserved, free] = [
        await publishedVehicle(ctx, owner, admin),
        await publishedVehicle(ctx, owner, admin),
        await publishedVehicle(ctx, owner, admin),
        await publishedVehicle(ctx, owner, admin),
      ];
      await ctx
        .http()
        .post(`/me/vehicles/${blocked}/blocks`)
        .set(asUser(owner))
        .send({ startAt: isoIn(4), endAt: isoIn(5) })
        .expect(201);
      await ctx
        .http()
        .post(`/me/vehicles/${maintained}/maintenances`)
        .set(asUser(owner))
        .send({ type: 'PREVENTIVE_MAINTENANCE', startAt: isoIn(2), endAt: isoIn(4) })
        .expect(201);
      booked.bookings.push({
        vehicleId: reserved,
        startAt: new Date(isoIn(5)),
        endAt: new Date(isoIn(8)),
      });

      expect(await searchIds(ctx, { ...COTONOU, ...period })).toEqual([free]);
      const later = { startAt: isoIn(20), endAt: isoIn(22) };
      expect((await searchIds(ctx, { ...COTONOU, ...later })).sort()).toEqual(
        [blocked, maintained, reserved, free].sort(),
      );
    });

    it('exclut les véhicules non conformes : documents expirés ou propriétaire non vérifié', async () => {
      const expired = await publishedVehicle(ctx, owner, admin);
      const otherOwner = await verifiedOwner(ctx, admin);
      const unverified = await publishedVehicle(ctx, otherOwner, admin);
      const kept = await publishedVehicle(ctx, owner, admin);
      await ctx.dataSource.query(
        `UPDATE vehicle_documents SET "expiryDate" = CURRENT_DATE - 1
         WHERE "vehicleId" = $1 AND type = 'INSURANCE'`,
        [expired],
      );
      await ctx.dataSource.query(`UPDATE users SET "kycStatus" = 'SUSPENDED' WHERE id = $1`, [
        otherOwner.id,
      ]);

      const ids = await searchIds(ctx, COTONOU);
      expect(ids).toEqual([kept]);
      expect(ids).not.toContain(unverified);
    });

    it('exclut un véhicule dont la durée minimale dépasse la période', async () => {
      const shortOk = await publishedVehicle(ctx, owner, admin);
      const longOnly = await publishedVehicle(ctx, owner, admin);
      await setPricing(ctx, owner, longOnly, { dailyPrice: 30_000, minRentalDays: 7 }).expect(200);
      expect(await searchIds(ctx, { ...COTONOU, ...period })).toEqual([shortOk]);
    });
  });

  describe('critère : les dates invalides empêchent le lancement de la recherche', () => {
    it.each([
      ['fin avant début', { startAt: isoIn(5), endAt: isoIn(3) }, 'PERIOD_INVALID'],
      ['dates passées', { startAt: isoIn(-3), endAt: isoIn(-1) }, 'PERIOD_IN_PAST'],
      ['date de fin manquante', { startAt: isoIn(3) }, 'SEARCH_DATES_INCOMPLETE'],
    ])('%s', async (_, dates, code) => {
      const { body } = await search(ctx, { ...COTONOU, ...dates }).expect(422);
      expect(body).toMatchObject({ code, message: expect.any(String) });
    });

    it('un lieu est obligatoire (ville, adresse géocodée ou position)', async () => {
      const { body } = await search(ctx, {}).expect(422);
      expect(body.code).toBe('SEARCH_LOCATION_REQUIRED');
      expect(body.message).toMatch(/géolocalisation/);
    });
  });

  describe('lieu et rayon', () => {
    it('le rayon par défaut est configurable, et extensible jusqu’au maximum', async () => {
      const near = await publishedVehicle(ctx, owner, admin);
      const far = await publishedVehicle(ctx, owner, admin, PORTO_NOVO);
      expect(await searchIds(ctx, COTONOU)).toEqual([near]);
      expect((await searchIds(ctx, { ...COTONOU, radiusKm: 40 })).sort()).toEqual(
        [near, far].sort(),
      );
      const { body } = await search(ctx, { ...COTONOU, radiusKm: 150 }).expect(422);
      expect(body).toMatchObject({
        code: 'SEARCH_RADIUS_TOO_LARGE',
        details: { maxRadiusKm: 100 },
      });
    });

    it('recherche par ville, sans tenir compte de la casse', async () => {
      await publishedVehicle(ctx, owner, admin);
      const portoNovo = await publishedVehicle(ctx, owner, admin, PORTO_NOVO);
      expect(await searchIds(ctx, { city: 'porto-novo' })).toEqual([portoNovo]);
    });

    it('sans résultat, propose des véhicules disponibles dans une zone élargie', async () => {
      const far = await publishedVehicle(ctx, owner, admin, PORTO_NOVO);
      const { body } = (await search(ctx, COTONOU).expect(200)) as { body: SearchBody };
      expect(body.total).toBe(0);
      expect(body.results).toEqual([]);
      expect(body.alternatives).toMatchObject({ reason: 'WIDER_AREA', radiusKm: 100 });
      expect(body.alternatives!.results.map((card) => card.id)).toEqual([far]);
    });

    it('sans résultat ni alternative, la réponse reste exploitable', async () => {
      const { body } = await search(ctx, { city: 'Parakou' }).expect(200);
      expect(body).toMatchObject({ total: 0, results: [], alternatives: null });
    });
  });

  describe('résultats', () => {
    it('affiche le prix de la période calculé par le moteur de prix (MFC-03E)', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const { body } = (await search(ctx, { ...COTONOU, ...period }).expect(200)) as {
        body: SearchBody;
      };
      const { body: quote } = await ctx
        .http()
        .get(`/vehicles/${id}/quote`)
        .query(period)
        .expect(200);
      expect(body.results[0].pricing).toEqual({
        currency: 'XOF',
        dailyPrice: 35_000,
        period: { days: quote.days, totalAmount: quote.totalAmount, includedKm: quote.includedKm },
      });
    });

    it('critère : la sélection d’un résultat ouvre la fiche détaillée correspondante', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const { body } = (await search(ctx, COTONOU).expect(200)) as { body: SearchBody };
      const { body: detail } = await ctx.http().get(`/vehicles/${body.results[0].id}`).expect(200);
      expect(detail).toMatchObject({
        id,
        brand: body.results[0].brand,
        model: body.results[0].model,
      });
    });

    it('ne révèle ni adresse, ni immatriculation, ni coordonnées exactes', async () => {
      await publishedVehicle(ctx, owner, admin);
      const { text } = await search(ctx, COTONOU).expect(200);
      expect(text).not.toMatch(/Rue 12\.345|plateNumber|"address"|AB \d{4} RB/);
    });
  });

  describe('historique des dernières recherches (utilisateur connecté)', () => {
    it('enregistre les recherches distinctes, les plus récentes d’abord', async () => {
      const renter = await registerAccount(ctx);
      await search(ctx, { city: 'Cotonou' }, renter).expect(200);
      await search(ctx, { ...COTONOU, radiusKm: 10 }, renter).expect(200);
      await search(ctx, { city: 'Cotonou', page: 2 }, renter).expect(200);
      await search(ctx, { city: 'Cotonou' }, renter).expect(200);

      const { body } = await ctx.http().get('/me/search-history').set(asUser(renter)).expect(200);
      expect(body.map((entry: { criteria: unknown }) => entry.criteria)).toEqual([
        { city: 'Cotonou' },
        { ...COTONOU, radiusKm: 10 },
      ]);

      await ctx.http().delete('/me/search-history').set(asUser(renter)).expect(204);
      const { body: cleared } = await ctx
        .http()
        .get('/me/search-history')
        .set(asUser(renter))
        .expect(200);
      expect(cleared).toEqual([]);
    });

    it('un visiteur cherche sans compte ; un jeton expiré ne bloque pas la recherche', async () => {
      await search(ctx, COTONOU).expect(200);
      await ctx
        .http()
        .get('/search/vehicles')
        .query(COTONOU)
        .set({ Authorization: 'Bearer jeton-invalide' })
        .expect(200);
      await ctx.http().get('/me/search-history').expect(401);
    });
  });
});
