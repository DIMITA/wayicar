import { BookedVehicles } from '../src/modules/search/booked-vehicles.port';
import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import { staff } from './support/kyc';
import { FakeBookedVehicles } from './support/search';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  asUser,
  completeVehicle,
  isoIn,
  publishedVehicle,
  verifiedOwner,
} from './support/vehicles';

interface FavoriteBody {
  vehicleId: string;
  status: string;
  vehicle: { id: string; brand: string; pricing: { dailyPrice: number } };
}

describe('MFC-04F Favoris', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  const booked = new FakeBookedVehicles();

  beforeAll(async () => {
    ctx = await createTestApp((builder) =>
      builder.overrideProvider(BookedVehicles).useValue(booked),
    );
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    booked.bookings = [];
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await registerAccount(ctx);
  });
  afterAll(() => ctx.app.close());

  const add = (vehicleId: string, account = renter) =>
    ctx.http().put(`/me/favorites/${vehicleId}`).set(asUser(account));
  const remove = (vehicleId: string) =>
    ctx.http().delete(`/me/favorites/${vehicleId}`).set(asUser(renter));
  const list = async (headers = asUser(renter)) =>
    (await ctx.http().get('/me/favorites').set(headers).expect(200)).body as FavoriteBody[];

  it('critère : un utilisateur peut ajouter et retirer un favori à tout moment', async () => {
    const id = await publishedVehicle(ctx, owner, admin);
    const { body } = await add(id).expect(200);
    expect(body).toMatchObject({ vehicleId: id, addedAt: expect.any(String) });
    await add(id).expect(200);
    expect((await list()).map((favorite) => favorite.vehicleId)).toEqual([id]);

    await remove(id).expect(204);
    await remove(id).expect(204);
    expect(await list()).toEqual([]);
  });

  it('critère : la liste est synchronisée entre les appareils connectés', async () => {
    const first = await publishedVehicle(ctx, owner, admin);
    const second = await publishedVehicle(ctx, owner, admin);
    await add(first).expect(200);
    const { body: otherDevice } = await ctx
      .http()
      .post('/auth/login')
      .send({ identifier: renter.email, password: renter.password })
      .expect(200);
    await ctx
      .http()
      .put(`/me/favorites/${second}`)
      .set(bearer(otherDevice.accessToken))
      .expect(200);

    expect((await list()).map((favorite) => favorite.vehicleId)).toEqual([second, first]);
    const { body: ids } = await ctx
      .http()
      .get('/me/favorites/ids')
      .set(bearer(otherDevice.accessToken))
      .expect(200);
    expect(ids).toEqual([second, first]);
  });

  it('critère : les favoris reflètent l’état réel des véhicules', async () => {
    const available = await publishedVehicle(ctx, owner, admin);
    const reserved = await publishedVehicle(ctx, owner, admin);
    const maintained = await publishedVehicle(ctx, owner, admin);
    const suspended = await publishedVehicle(ctx, owner, admin);
    for (const id of [available, reserved, maintained, suspended]) await add(id).expect(200);

    booked.bookings.push({
      vehicleId: reserved,
      startAt: new Date(isoIn(-1)),
      endAt: new Date(isoIn(2)),
    });
    await ctx
      .http()
      .post(`/me/vehicles/${maintained}/maintenances`)
      .set(asUser(owner))
      .send({ type: 'BREAKDOWN', startAt: new Date().toISOString() })
      .expect(201);
    await ctx
      .http()
      .post(`/admin/vehicles/${suspended}/suspend`)
      .set(asUser(admin))
      .send({ reason: 'TERMS_VIOLATION', message: 'Signalement confirmé.' })
      .expect(200);

    const statuses = Object.fromEntries(
      (await list()).map((favorite) => [favorite.vehicleId, favorite.status]),
    );
    expect(statuses).toEqual({
      [available]: 'AVAILABLE',
      [reserved]: 'RESERVED',
      [maintained]: 'UNAVAILABLE',
      [suspended]: 'SUSPENDED',
    });
  });

  it('un véhicule archivé ou supprimé disparaît automatiquement des favoris', async () => {
    const archived = await publishedVehicle(ctx, owner, admin);
    const deleted = await publishedVehicle(ctx, owner, admin);
    const kept = await publishedVehicle(ctx, owner, admin);
    for (const id of [archived, deleted, kept]) await add(id).expect(200);

    await ctx.http().post(`/me/vehicles/${archived}/archive`).set(asUser(owner)).expect(200);
    await ctx.http().delete(`/me/vehicles/${deleted}`).set(asUser(owner)).expect(204);

    expect((await list()).map((favorite) => favorite.vehicleId)).toEqual([kept]);
    const { body: ids } = await ctx.http().get('/me/favorites/ids').set(asUser(renter)).expect(200);
    expect(ids).toEqual([kept]);
  });

  it('critère : les liens ouvrent correctement la fiche véhicule', async () => {
    const id = await publishedVehicle(ctx, owner, admin);
    await add(id).expect(200);
    const [favorite] = await list();
    const { body: fiche } = await ctx.http().get(`/vehicles/${favorite.vehicle.id}`).expect(200);
    expect(favorite.vehicle).toMatchObject({
      brand: fiche.brand,
      pricing: { dailyPrice: fiche.pricing.dailyPrice },
    });
  });

  it('seules les annonces en ligne peuvent être ajoutées ; les visiteurs doivent se connecter', async () => {
    const draft = await completeVehicle(ctx, owner);
    const { body } = await add(draft).expect(404);
    expect(body.code).toBe('VEHICLE_NOT_FOUND');
    const online = await publishedVehicle(ctx, owner, admin);
    await ctx.http().put(`/me/favorites/${online}`).expect(401);
    await ctx.http().get('/me/favorites').expect(401);
  });

  it('les favoris d’un utilisateur ne sont pas visibles des autres', async () => {
    const id = await publishedVehicle(ctx, owner, admin);
    await add(id).expect(200);
    const other = await registerAccount(ctx);
    expect(await list(asUser(other))).toEqual([]);
  });
});
