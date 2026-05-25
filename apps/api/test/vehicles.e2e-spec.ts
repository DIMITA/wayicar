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
});
