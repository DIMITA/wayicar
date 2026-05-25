import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { signInTestUser } from './helpers/sign-in';
import { db, users } from '@carpool/db';
import { eq } from 'drizzle-orm';

describe('Vehicles (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let userId: string;

  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = m.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    ({ accessToken, userId } = await signInTestUser(app));
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, userId));
    await app.close();
  });

  describe('POST /users/me/vehicle-photo/upload-signature', () => {
    it('returns a signed payload scoped to the user folder', async () => {
      const res = await request(app.getHttpServer())
        .post('/users/me/vehicle-photo/upload-signature')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ publicId: 'vehicle-front-1' });
      expect(res.status).toBe(201);
      expect(res.body.signature).toBeDefined();
      expect(res.body.timestamp).toBeDefined();
      expect(res.body.cloudName).toBeDefined();
      expect(res.body.apiKey).toBeDefined();
      expect(res.body.folder).toBe(`carpool/vehicle-photos/${userId}`);
      expect(res.body.publicId).toBe('vehicle-front-1');
    });

    it('rejects missing publicId', async () => {
      const res = await request(app.getHttpServer())
        .post('/users/me/vehicle-photo/upload-signature')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({});
      expect(res.status).toBe(400);
    });

    it('rejects path-traversal in publicId', async () => {
      const res = await request(app.getHttpServer())
        .post('/users/me/vehicle-photo/upload-signature')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ publicId: '../other-user/avatar' });
      expect(res.status).toBe(400);
    });

    it('requires auth', async () => {
      const res = await request(app.getHttpServer())
        .post('/users/me/vehicle-photo/upload-signature')
        .send({ publicId: 'vehicle-front-1' });
      expect(res.status).toBe(401);
    });
  });

  const sixPhotosFor = (uid: string) =>
    ['front', 'rear', 'left', 'right', 'interior_front', 'interior_rear'].map((slot, i) => ({
      slot,
      url: `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${uid}/${slot}.jpg`,
      orderIdx: i,
    }));

  const validVehicleBody = (uid: string) => ({
    make: 'Toyota', model: 'RAV4', year: 2018,
    plateNumber: 'E2E-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0'),
    mileageKm: 120000,
    fuelType: 'essence', transmission: 'manual', seats: 5, acAvailable: true,
    equipment: ['gps'], kmIncludedPerDay: 200, extraKmPriceFcfa: 0,
    smokingForbidden: true, petsForbidden: false,
    dailyPriceFcfa: 25000, withDriverAvailable: false,
    pickupAddress: 'Plateau', deliveryRadiusKm: 0,
    photos: sixPhotosFor(uid),
  });

  describe('POST /vehicles', () => {
    it('creates a vehicle with 6 photos and returns the row', async () => {
      const res = await request(app.getHttpServer())
        .post('/vehicles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(validVehicleBody(userId));
      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.status).toBe('pending');
    });

    it('rejects a photo url outside the user folder', async () => {
      const body = validVehicleBody(userId);
      body.photos[0].url = 'https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/another/front.jpg';
      const res = await request(app.getHttpServer())
        .post('/vehicles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(body);
      expect(res.status).toBe(400);
    });

    it('rejects payload with duplicate slot', async () => {
      const body = validVehicleBody(userId);
      body.photos[5].slot = 'front';
      const res = await request(app.getHttpServer())
        .post('/vehicles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(body);
      expect(res.status).toBe(400);
    });
  });

  describe('GET /users/me/vehicles', () => {
    it('returns the user vehicles', async () => {
      const res = await request(app.getHttpServer())
        .get('/users/me/vehicles')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('PATCH /vehicles/:id/availability', () => {
    it('sets blocked dates idempotently', async () => {
      const created = await request(app.getHttpServer())
        .post('/vehicles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(validVehicleBody(userId));
      const vehicleId = created.body.id;

      const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      const res = await request(app.getHttpServer())
        .patch(`/vehicles/${vehicleId}/availability`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ blocked: [tomorrow] });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });
  });

  describe('Cross-vehicle authorization', () => {
    it('PATCH /vehicles/:id/availability refuses when caller is not the host', async () => {
      // Create vehicle as the main user
      const created = await request(app.getHttpServer())
        .post('/vehicles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(validVehicleBody(userId));
      const otherVehicleId = created.body.id;

      // Sign in as a different user
      const { accessToken: hackerToken, userId: hackerId } = await signInTestUser(app);
      try {
        const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
        const res = await request(app.getHttpServer())
          .patch(`/vehicles/${otherVehicleId}/availability`)
          .set('Authorization', `Bearer ${hackerToken}`)
          .send({ blocked: [tomorrow] });
        expect(res.status).toBe(403);
      } finally {
        await db.delete(users).where(eq(users.id, hackerId));
      }
    });
  });
});
