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
    it('accepts a URL that contains the user\'s own profile-photos folder', async () => {
      const photoUrl = `https://res.cloudinary.com/demo/image/upload/v1/carpool/profile-photos/${userId}/avatar-1.jpg`;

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

    it('rejects a URL that does not contain carpool/profile-photos/<userId>', async () => {
      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ photoUrl: 'https://example.com/some-random-image.jpg' })
        .expect(400);
    });

    it('rejects a URL pointing at another user\'s folder', async () => {
      const otherUserId = '00000000-0000-0000-0000-000000000001';
      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ photoUrl: `https://res.cloudinary.com/demo/image/upload/v1/carpool/profile-photos/${otherUserId}/avatar.jpg` })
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
          photoUrl: `https://res.cloudinary.com/demo/image/upload/v1/carpool/profile-photos/${userId}/avatar.jpg`,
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

  describe('POST /users/me/photo/upload-signature', () => {
    it('returns a signed payload', async () => {
      const { accessToken: tok, userId: uid } = await signInTestUser(app);
      const res = await request(app.getHttpServer())
        .post('/users/me/photo/upload-signature')
        .set('Authorization', `Bearer ${tok}`)
        .send({ publicId: 'avatar-123' });
      expect(res.status).toBe(201);
      expect(res.body.signature).toBeDefined();
      expect(res.body.timestamp).toBeDefined();
      expect(res.body.apiKey).toBeDefined();
      expect(res.body.cloudName).toBeDefined();
      expect(res.body.folder).toBe(`carpool/profile-photos/${uid}`);
      expect(res.body.publicId).toBe('avatar-123');
      await db.delete(users).where(eq(users.id, uid));
    });

    it('rejects missing publicId', async () => {
      const res = await request(app.getHttpServer())
        .post('/users/me/photo/upload-signature')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({});
      expect(res.status).toBe(400);
    });

    it('requires auth', async () => {
      const res = await request(app.getHttpServer())
        .post('/users/me/photo/upload-signature')
        .send({ publicId: 'avatar-123' });
      expect(res.status).toBe(401);
    });

    it('POST /users/me/photo/upload-signature rejects path-traversal publicId', async () => {
      const { accessToken } = await signInTestUser(app);
      const res = await request(app.getHttpServer())
        .post('/users/me/photo/upload-signature')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ publicId: '../another-user/avatar' });
      expect(res.status).toBe(400);
    });
  });
});
