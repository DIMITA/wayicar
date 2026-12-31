import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  eventTypes,
  getBooking,
  hoursAfter,
  inHours,
  readyRenter,
  requestBooking,
  subjectsOf,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { setPricing, verifiedOwner } from './support/vehicles';

const DELIVERY = { radiusKm: 15, baseFee: 2_000, feePerKm: 300 };
/** À 6 km entamés de la position du véhicule (6,35 / 2,38). */
const PLACE = {
  kind: 'AIRPORT',
  address: 'Aéroport de Cadjèhoun',
  latitude: 6.395,
  longitude: 2.38,
};
const FEE = 3_800;

describe('Livraison (WF-35) et demi-journée (§1.4)', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.scheduler.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin, {
      halfDayPrice: 20_000,
      delivery: DELIVERY,
      includedKmPerDay: 101,
      extraKmPrice: 100,
    });
  });
  afterAll(() => ctx.app.close());

  const request = (hours = 48, extra: Record<string, unknown> = {}) => ({
    vehicleId,
    startAt: inHours(ctx, 48),
    endAt: inHours(ctx, 48 + hours),
    ...extra,
  });
  const quote = (body: Record<string, unknown>) => ctx.http().post('/bookings/quote').send(body);
  const search = (params: string) =>
    ctx.http().get(`/search/vehicles?city=Cotonou&${params}`).expect(200);

  it('ajoute les frais de livraison au devis, visibles avant paiement', async () => {
    const { body } = await quote(request(48, { delivery: PLACE })).expect(200);
    expect(body.delivery).toEqual({ kind: 'AIRPORT', distanceKm: 6, fee: FEE });
    expect(body.price).toMatchObject({ optionsAmount: FEE, totalAmount: 70_000 + FEE });
  });

  it('refuse un lieu hors zone ou un véhicule sans livraison', async () => {
    const far = { ...PLACE, latitude: 6.7 };
    expect((await quote(request(48, { delivery: far })).expect(422)).body.code).toBe(
      'DELIVERY_OUT_OF_ZONE',
    );
    await setPricing(ctx, owner, vehicleId, { dailyPrice: 35_000, delivery: null }).expect(200);
    expect((await quote(request(48, { delivery: PLACE })).expect(422)).body.code).toBe(
      'DELIVERY_NOT_OFFERED',
    );
  });

  it('refuse une offre de livraison hors des bornes de la plateforme', async () => {
    const wrong = { dailyPrice: 35_000, delivery: { ...DELIVERY, radiusKm: 500 } };
    expect((await setPricing(ctx, owner, vehicleId, wrong).expect(422)).body.code).toBe(
      'DELIVERY_OFFER_OUT_OF_RANGE',
    );
  });

  it('masque l’adresse au propriétaire jusqu’au paiement', async () => {
    const { body } = await requestBooking(ctx, renter, {
      ...request(),
      delivery: PLACE,
    } as never).expect(201);
    expect(body.delivery).toMatchObject({ address: PLACE.address, fee: FEE });
    const { body: seen } = await getBooking(ctx, owner, body.id).expect(200);
    expect(seen.delivery).toMatchObject({ kind: 'AIRPORT', distanceKm: 6, address: null });
  });

  it('se termine par l’arrivée du véhicule puis la confirmation du locataire', async () => {
    const booking = await confirmedBooking(ctx, { renter, owner, admin }, {
      ...request(),
      delivery: PLACE,
    } as never);
    const { body: seen } = await getBooking(ctx, owner, booking.id).expect(200);
    expect(seen.delivery.address).toBe(PLACE.address);
    expect((await act(ctx, renter, booking.id, 'delivery/confirm').expect(409)).body.code).toBe(
      'DELIVERY_NOT_ARRIVED',
    );
    await act(ctx, renter, booking.id, 'delivery/arrived').expect(403);
    await act(ctx, owner, booking.id, 'delivery/arrived').expect(200);
    await act(ctx, owner, booking.id, 'delivery/arrived').expect(200);
    const { body } = await act(ctx, renter, booking.id, 'delivery/confirm').expect(200);
    expect(body.delivery.status).toBe('RECEIVED');
    const events = await eventTypes(ctx, renter, booking.id);
    expect(events.filter((type) => type.startsWith('DELIVERY'))).toEqual([
      'DELIVERY_ARRIVED',
      'DELIVERY_RECEIVED',
    ]);
    expect(subjectsOf(ctx, renter)).toContain('Votre véhicule est arrivé');
    expect(subjectsOf(ctx, owner)).toContain('Livraison confirmée');
  });

  it('garde les frais de livraison quand la réservation est prolongée', async () => {
    const booking = await confirmedBooking(ctx, { renter, owner, admin }, {
      ...request(),
      delivery: PLACE,
    } as never);
    const { body } = await act(ctx, renter, booking.id, 'changes', {
      endAt: hoursAfter(booking.endAt as string, 24),
    }).expect(201);
    expect(body.price.optionsAmount).toBe(FEE);
    expect(body.chargeAmount).toBe(35_000);
  });

  it('facture une demi-journée jusqu’à 6 heures, une journée au-delà', async () => {
    const { body: half } = await quote(request(6)).expect(200);
    expect(half.price.rentalAmount).toBe(20_000);
    expect(half.quote).toMatchObject({ halfDay: true, days: 1, includedKm: 51 });
    const { body: full } = await quote(request(7)).expect(200);
    expect(full.price.rentalAmount).toBe(35_000);
  });

  it('filtre les véhicules livrés et donne le prix de la demi-journée', async () => {
    const other = await bookableVehicle(ctx, owner, admin);
    const ids = (body: { results: { id: string }[] }) => body.results.map(({ id }) => id);
    expect(ids((await search('delivery=true')).body)).toEqual([vehicleId]);
    expect(ids((await search('delivery=false')).body)).toEqual([other]);
    const { startAt, endAt } = request(5);
    const { body } = await search(`startAt=${startAt}&endAt=${endAt}&delivery=true`);
    expect(body.results[0]).toMatchObject({
      delivery: true,
      pricing: { period: { totalAmount: 20_000 } },
    });
  });

  it('montre l’offre sur la fiche publique', async () => {
    const { body } = await ctx
      .http()
      .get(`/vehicles/${vehicleId}`)
      .set(bearer(renter.accessToken))
      .expect(200);
    expect(body.pricing).toMatchObject({ halfDayPrice: 20_000, delivery: DELIVERY });
  });
});
