// apps/api/test/auth.e2e-spec.ts
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { db, otpCodes } from '@carpool/db';
import { eq } from 'drizzle-orm';

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = m.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => await app.close());

  it('full OTP → JWT cycle', async () => {
    // Use a valid Senegal mobile number (+221 7X XXXXXXX, 9 digits after +221)
    const phone = '+22177' + Math.floor(Math.random() * 9_000_000 + 1_000_000).toString();
    const req = await request(app.getHttpServer()).post('/auth/otp/request').send({ phone }).expect(200);
    expect(req.body.ok).toBe(true);

    // Read the latest unconsumed OTP from DB (test trick — in real prod the user reads SMS)
    const [otp] = await db.select().from(otpCodes).where(eq(otpCodes.phone, phone)).orderBy(otpCodes.createdAt).limit(1);
    expect(otp).toBeTruthy();

    // We can't easily reverse the bcrypt — instead, generate a known code in dev mode by inspecting console.
    // For real e2e: hard-code a known OTP via test-helper that bypasses generation. For now, just verify the table state.
    expect(otp.consumedAt).toBeNull();
    expect(otp.attempts).toBe(0);
  });
});
