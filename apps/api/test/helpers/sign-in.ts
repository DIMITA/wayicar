// apps/api/test/helpers/sign-in.ts
//
// Bypasses OTP entirely for e2e tests.
// Inserts a user row directly in the DB and mints a valid JWT.
// Reused by users.e2e-spec.ts (T2), and future T3/T4 tests.

import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { db, users } from '@carpool/db';

export interface TestSession {
  accessToken: string;
  userId: string;
}

export function randomPhone(): string {
  return '+221' + Math.floor(Math.random() * 900_000_000 + 100_000_000).toString();
}

export async function signInTestUser(app: INestApplication): Promise<TestSession> {
  // Generate a unique phone to avoid conflicts between test runs
  const phone = randomPhone();

  const [user] = await db
    .insert(users)
    .values({ phone })
    .returning();

  const jwtService = app.get(JwtService);
  const accessToken = await jwtService.signAsync(
    { sub: user.id, role: 'user' },
    {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: 900,
    },
  );

  return { accessToken, userId: user.id };
}
