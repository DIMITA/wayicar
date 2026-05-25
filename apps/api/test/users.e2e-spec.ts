// apps/api/test/users.e2e-spec.ts
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { signInTestUser } from './helpers/sign-in';

describe('Users (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;

  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = m.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    ({ accessToken } = await signInTestUser(app));
  });

  afterAll(async () => await app.close());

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
});
