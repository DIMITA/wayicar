import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { signInTestUser } from './helpers/sign-in';
import { db, users, vehicles, vehiclePhotos } from '@carpool/db';
import { eq, inArray } from 'drizzle-orm';

describe('GET /vehicles/search (e2e)', () => {
  let app: INestApplication;
  let userId: string;
  let vehicleAId: string;
  let vehicleBId: string;
  let vehicleCId: string;

  const sixPhotosFor = (vehicleId: string, uid: string) =>
    ['front', 'rear', 'left', 'right', 'interior_front', 'odometer'].map((slot, i) => ({
      vehicleId,
      slot,
      url: `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${uid}/${slot}.jpg`,
      orderIdx: i,
    }));

  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = m.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    ({ userId } = await signInTestUser(app));

    // Vehicle A: approved, Plateau Dakar, auto, 5 seats, 25000 FCFA
    const [vA] = await db
      .insert(vehicles)
      .values({
        hostUserId: userId,
        make: 'Toyota',
        model: 'RAV4',
        year: 2018,
        plateNumber: 'SRCH-A-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0'),
        mileageKm: 50000,
        fuelType: 'essence',
        transmission: 'auto',
        seats: 5,
        acAvailable: true,
        equipment: [],
        kmIncludedPerDay: 200,
        extraKmPriceFcfa: 0,
        smokingForbidden: true,
        petsForbidden: false,
        dailyPriceFcfa: 25000,
        withDriverAvailable: false,
        pickupAddress: 'Plateau, Dakar',
        deliveryRadiusKm: 0,
        status: 'approved',
      })
      .returning();
    vehicleAId = vA.id;
    await db.insert(vehiclePhotos).values(sixPhotosFor(vehicleAId, userId));

    // Vehicle B: approved, Almadies Dakar, manual, 4 seats, 15000 FCFA
    const [vB] = await db
      .insert(vehicles)
      .values({
        hostUserId: userId,
        make: 'Honda',
        model: 'Civic',
        year: 2020,
        plateNumber: 'SRCH-B-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0'),
        mileageKm: 30000,
        fuelType: 'essence',
        transmission: 'manual',
        seats: 4,
        acAvailable: true,
        equipment: [],
        kmIncludedPerDay: 150,
        extraKmPriceFcfa: 0,
        smokingForbidden: true,
        petsForbidden: false,
        dailyPriceFcfa: 15000,
        withDriverAvailable: false,
        pickupAddress: 'Almadies, Dakar',
        deliveryRadiusKm: 0,
        status: 'approved',
      })
      .returning();
    vehicleBId = vB.id;
    await db.insert(vehiclePhotos).values(sixPhotosFor(vehicleBId, userId));

    // Vehicle C: pending, Plateau Dakar — must never appear in search results
    const [vC] = await db
      .insert(vehicles)
      .values({
        hostUserId: userId,
        make: 'Renault',
        model: 'Logan',
        year: 2019,
        plateNumber: 'SRCH-C-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0'),
        mileageKm: 80000,
        fuelType: 'diesel',
        transmission: 'manual',
        seats: 5,
        acAvailable: false,
        equipment: [],
        kmIncludedPerDay: 100,
        extraKmPriceFcfa: 0,
        smokingForbidden: false,
        petsForbidden: false,
        dailyPriceFcfa: 12000,
        withDriverAvailable: false,
        pickupAddress: 'Plateau, Dakar',
        deliveryRadiusKm: 0,
        status: 'pending',
      })
      .returning();
    vehicleCId = vC.id;
  });

  afterAll(async () => {
    const vehicleIds = [vehicleAId, vehicleBId, vehicleCId].filter(Boolean);
    if (vehicleIds.length > 0) {
      // vehiclePhotos deleted via cascade, but delete explicitly to be safe
      await db.delete(vehiclePhotos).where(inArray(vehiclePhotos.vehicleId, vehicleIds));
      await db.delete(vehicles).where(inArray(vehicles.id, vehicleIds));
    }
    await db.delete(users).where(eq(users.id, userId));
    await app.close();
  });

  it('GET /vehicles/search returns only approved vehicles (A and B, not C)', async () => {
    const res = await request(app.getHttpServer()).get('/vehicles/search');
    expect(res.status).toBe(200);
    expect(res.body.page).toBe(1);
    expect(res.body.pageSize).toBe(20);

    const returnedIds: string[] = res.body.items.map((i: any) => i.id);
    expect(returnedIds).toContain(vehicleAId);
    expect(returnedIds).toContain(vehicleBId);
    expect(returnedIds).not.toContain(vehicleCId);

    // total must be at least 2 (other test runs may have leftover approved vehicles)
    expect(res.body.total).toBeGreaterThanOrEqual(2);

    // Validate shape of first item
    const itemA = res.body.items.find((i: any) => i.id === vehicleAId);
    expect(itemA).toBeDefined();
    expect(itemA.make).toBe('Toyota');
    expect(itemA.photos).toBeInstanceOf(Array);
    expect(itemA.photos.length).toBe(6);
    expect(itemA.host).toBeDefined();
    expect(itemA.host.id).toBe(userId);
  });

  it('GET /vehicles/search?city=plateau returns only vehicle A', async () => {
    const res = await request(app.getHttpServer()).get('/vehicles/search?city=plateau');
    expect(res.status).toBe(200);
    const returnedIds: string[] = res.body.items.map((i: any) => i.id);
    expect(returnedIds).toContain(vehicleAId);
    expect(returnedIds).not.toContain(vehicleBId);
    expect(returnedIds).not.toContain(vehicleCId);
    expect(res.body.total).toBeGreaterThanOrEqual(1);
  });

  it('GET /vehicles/search?transmission=auto returns only vehicle A', async () => {
    const res = await request(app.getHttpServer()).get('/vehicles/search?transmission=auto');
    expect(res.status).toBe(200);
    const returnedIds: string[] = res.body.items.map((i: any) => i.id);
    expect(returnedIds).toContain(vehicleAId);
    expect(returnedIds).not.toContain(vehicleBId);
  });

  it('GET /vehicles/search?sort=price_asc returns vehicle B before A', async () => {
    const res = await request(app.getHttpServer()).get('/vehicles/search?sort=price_asc&city=dakar');
    expect(res.status).toBe(200);
    const ids: string[] = res.body.items.map((i: any) => i.id);
    const idxB = ids.indexOf(vehicleBId);
    const idxA = ids.indexOf(vehicleAId);
    expect(idxB).toBeGreaterThanOrEqual(0);
    expect(idxA).toBeGreaterThanOrEqual(0);
    expect(idxB).toBeLessThan(idxA);
  });

  it('GET /vehicles/search?priceMaxFcfa=20000 returns only vehicle B', async () => {
    const res = await request(app.getHttpServer()).get('/vehicles/search?priceMaxFcfa=20000');
    expect(res.status).toBe(200);
    const returnedIds: string[] = res.body.items.map((i: any) => i.id);
    expect(returnedIds).toContain(vehicleBId);
    expect(returnedIds).not.toContain(vehicleAId);
    expect(returnedIds).not.toContain(vehicleCId);
  });

  it('GET /vehicles/search requires no authentication', async () => {
    const res = await request(app.getHttpServer()).get('/vehicles/search');
    expect(res.status).toBe(200);
  });

  it('GET /vehicles/search?pageSize=1 paginates correctly', async () => {
    const res = await request(app.getHttpServer()).get('/vehicles/search?pageSize=1&page=1&city=dakar&sort=price_asc');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(1);
    expect(res.body.pageSize).toBe(1);
    expect(res.body.page).toBe(1);
  });
});
