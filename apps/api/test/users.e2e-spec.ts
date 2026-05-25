// apps/api/test/users.e2e-spec.ts
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { signInTestUser } from './helpers/sign-in';
import { db, users } from '@carpool/db';
import { eq } from 'drizzle-orm';

describe('Users (e2e)', () => {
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

  describe('PATCH /users/me — photoUrl', () => {
    it('accepts a valid URL with protocol and persists it', async () => {
      const photoUrl = 'https://res.cloudinary.com/demo/image/upload/sample.jpg';

      const res = await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ photoUrl })
        .expect(200);

      expect(res.body.photoUrl).toBe(photoUrl);
    });

    it('rejects a value that is not a valid URL', async () => {
      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ photoUrl: 'not-a-url' })
        .expect(400);
    });
  });

  describe('GET /users/me — profileComplete', () => {
    it('returns profileComplete=false on a fresh user', async () => {
      const res = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body.profileComplete).toBe(false);
    });

    it('returns profileComplete=true after PATCH with all 5 fields', async () => {
      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          firstName: 'Awa',
          lastName: 'Diallo',
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
          city: 'Dakar',
          role: 'guest',
        })
        .expect(200);

      const res = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body.profileComplete).toBe(true);
    });
  });
});
