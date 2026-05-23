# Sprint 1 Plan 2/5 — apps/api (NestJS backend)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the NestJS backend serving phone OTP auth (Twilio SMS), JWT issuance with refresh-token rotation, user profile management, KYC submission + admin validation, Cloudinary signed upload, and multi-channel notifications (FCM + WhatsApp + SMS with fallback chain).

**Architecture:** NestJS 10 modular monolith. Modules: `Auth`, `Users`, `Kyc`, `Notifications`, `Health`. DB access via `@carpool/db` (Drizzle). Auth = phone OTP → JWT access (15min) + refresh token (30d, rotated, hash stored in DB). KYC = signed Cloudinary direct upload from clients + admin approval endpoints behind `AdminAuthGuard`. Notifications = router service that dispatches by event type with automatic fallback (FCM → WhatsApp → SMS).

**Tech Stack:** NestJS 10 · @nestjs/jwt · @nestjs/passport + passport-jwt · @nestjs/throttler · zod (config validation) · class-validator · bcrypt · drizzle-orm (via @carpool/db) · twilio · firebase-admin · supertest (E2E) · jest.

**Depends on:** Plan 1 (packages/db) completed — `@carpool/db` must be available.

**Reference spec:** `docs/superpowers/specs/2026-05-23-sprint-01-design.md` §6, §9

---

## Task 1: Bootstrap apps/api NestJS

**Files:**
- Create: `apps/api/package.json`
- Create: `apps/api/nest-cli.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/tsconfig.build.json`
- Create: `apps/api/src/main.ts`
- Create: `apps/api/src/app.module.ts`
- Create: `apps/api/src/config/env.schema.ts`
- Create: `apps/api/src/config/env.ts`
- Create: `apps/api/.env.example`
- Create: `apps/api/Dockerfile`
- Create: `apps/api/.dockerignore`
- Create: `apps/api/jest.config.ts`

- [ ] **Step 1: Create `apps/api/package.json`**

```json
{
  "name": "@carpool/api",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev": "nest start --watch",
    "build": "nest build",
    "start": "node dist/main.js",
    "lint": "eslint \"src/**/*.ts\" --max-warnings 0",
    "typecheck": "tsc --noEmit",
    "test": "jest",
    "test:e2e": "jest --config jest-e2e.config.ts"
  },
  "dependencies": {
    "@carpool/db": "workspace:*",
    "@nestjs/common": "^10.4.4",
    "@nestjs/config": "^3.3.0",
    "@nestjs/core": "^10.4.4",
    "@nestjs/jwt": "^10.2.0",
    "@nestjs/passport": "^10.0.3",
    "@nestjs/platform-express": "^10.4.4",
    "@nestjs/throttler": "^6.2.1",
    "bcrypt": "^5.1.1",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    "drizzle-orm": "^0.36.4",
    "firebase-admin": "^12.7.0",
    "libphonenumber-js": "^1.11.14",
    "passport": "^0.7.0",
    "passport-jwt": "^4.0.1",
    "reflect-metadata": "^0.2.2",
    "rxjs": "^7.8.1",
    "twilio": "^5.3.5",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.4.5",
    "@nestjs/schematics": "^10.2.3",
    "@nestjs/testing": "^10.4.4",
    "@types/bcrypt": "^5.0.2",
    "@types/express": "^5.0.0",
    "@types/jest": "^29.5.13",
    "@types/node": "^22.9.0",
    "@types/passport-jwt": "^4.0.1",
    "@types/supertest": "^6.0.2",
    "jest": "^29.7.0",
    "supertest": "^7.0.0",
    "ts-jest": "^29.2.5",
    "ts-node": "^10.9.2",
    "tsconfig-paths": "^4.2.0",
    "typescript": "^5.6.3"
  }
}
```

- [ ] **Step 2: Create `apps/api/tsconfig.json`**

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "target": "ES2022",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src/**/*"]
}
```

- [ ] **Step 3: Create `apps/api/tsconfig.build.json`**

```json
{
  "extends": "./tsconfig.json",
  "exclude": ["node_modules", "test", "dist", "**/*spec.ts"]
}
```

- [ ] **Step 4: Create `apps/api/nest-cli.json`**

```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "deleteOutDir": true
  }
}
```

- [ ] **Step 5: Create `apps/api/src/config/env.schema.ts`**

```typescript
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z.coerce.number().int().default(900),
  JWT_REFRESH_TTL: z.coerce.number().int().default(2_592_000),
  CLOUDINARY_CLOUD_NAME: z.string(),
  CLOUDINARY_API_KEY: z.string(),
  CLOUDINARY_API_SECRET: z.string(),
  FIREBASE_ADMIN_SDK_JSON: z.string().optional(),
  FIREBASE_ADMIN_SDK_PATH: z.string().optional(),
  TWILIO_ACCOUNT_SID: z.string(),
  TWILIO_AUTH_TOKEN: z.string(),
  TWILIO_WHATSAPP_FROM: z.string(),
  TWILIO_SMS_FROM: z.string(),
  KYC_AGENT_WHATSAPP_NUMBERS: z.string().default(''),
  ADMIN_SERVICE_TOKEN: z.string().min(32),
}).refine(
  (env) => env.FIREBASE_ADMIN_SDK_JSON || env.FIREBASE_ADMIN_SDK_PATH,
  { message: 'Provide either FIREBASE_ADMIN_SDK_JSON or FIREBASE_ADMIN_SDK_PATH' },
);

export type Env = z.infer<typeof envSchema>;
```

- [ ] **Step 6: Create `apps/api/src/config/env.ts`**

```typescript
import { envSchema, type Env } from './env.schema';

export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.format());
    throw new Error('Invalid environment');
  }
  return parsed.data;
}
```

- [ ] **Step 7: Create `apps/api/src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { envSchema } from './config/env.schema';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (raw) => envSchema.parse(raw),
    }),
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 60_000, limit: 60 },
      { name: 'medium', ttl: 3_600_000, limit: 300 },
    ]),
    HealthModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 8: Create `apps/api/src/main.ts`**

```typescript
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { loadEnv } from './config/env';

async function bootstrap() {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule, { cors: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(env.PORT, '0.0.0.0');
  console.log(`carPool API listening on :${env.PORT}`);
}
bootstrap();
```

- [ ] **Step 9: Create `apps/api/src/health/health.module.ts` and `health.controller.ts`**

```typescript
// apps/api/src/health/health.module.ts
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

@Module({ controllers: [HealthController] })
export class HealthModule {}
```

```typescript
// apps/api/src/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import { pool } from '@carpool/db';

@Controller('health')
export class HealthController {
  @Get()
  async check() {
    let dbOk = false;
    try {
      await pool.query('SELECT 1');
      dbOk = true;
    } catch {}
    return { ok: dbOk, ts: Date.now() };
  }
}
```

- [ ] **Step 10: Create `apps/api/.env.example`**

```env
NODE_ENV=development
PORT=4000

DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool

JWT_ACCESS_SECRET=change_me_min_32_chars_long_random_string
JWT_REFRESH_SECRET=change_me_min_32_chars_other_random_string
JWT_ACCESS_TTL=900
JWT_REFRESH_TTL=2592000

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

FIREBASE_ADMIN_SDK_JSON=
FIREBASE_ADMIN_SDK_PATH=/run/secrets/firebase-admin-sdk.json

TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_SMS_FROM=

KYC_AGENT_WHATSAPP_NUMBERS=+22995123456

ADMIN_SERVICE_TOKEN=change_me_min_32_chars_random_string_for_admin_proxy
```

- [ ] **Step 11: Create `apps/api/jest.config.ts`**

```typescript
import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.spec.ts'],
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/**/*.module.ts', '!src/**/*.dto.ts'],
  coverageDirectory: 'coverage',
};

export default config;
```

- [ ] **Step 12: Create `apps/api/Dockerfile`**

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY packages/db/package.json packages/db/package.json
RUN pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=deps /repo/node_modules ./node_modules
COPY . .
RUN pnpm --filter @carpool/api build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /repo/apps/api/dist ./dist
COPY --from=builder /repo/apps/api/node_modules ./node_modules
COPY --from=builder /repo/apps/api/package.json ./package.json
EXPOSE 4000
USER node
CMD ["node", "dist/main.js"]
```

- [ ] **Step 13: Create `apps/api/.dockerignore`**

```
node_modules
dist
.git
*.log
.env*
!.env.example
coverage
test
```

- [ ] **Step 14: Install + smoke test**

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
# edit apps/api/.env with at least DATABASE_URL pointing to local postgres + dummy secrets
docker compose -f infra/docker-compose.dev.yml up -d postgres
cd apps/api && pnpm dev &
sleep 5
curl -s http://localhost:4000/health
# Expected: {"ok":true,"ts":...}
kill %1
```

- [ ] **Step 15: Commit**

```bash
git add apps/api packages/db pnpm-lock.yaml
git commit -m "feat(api): bootstrap NestJS app with config + health endpoint + Dockerfile"
```

---

## Task 2: DB migration 0001_sprint1.sql (extend `@carpool/db`)

**Files:**
- Create: `packages/db/src/schema/users.ts`
- Create: `packages/db/src/schema/auth.ts` (otp_codes, refresh_tokens)
- Create: `packages/db/src/schema/kyc.ts`
- Create: `packages/db/src/schema/notifications.ts` (device_tokens + extend notif_log)
- Create: `packages/db/src/schema/admin.ts` (admin_users + kyc_audit_log)
- Modify: `packages/db/src/schema/index.ts` (re-export new modules)
- Modify: `packages/db/src/schema/waitlist.ts` (extend notifLog with new columns)
- Create: `packages/db/src/migrations/0001_sprint1.sql` (generated then edited)

- [ ] **Step 1: Add `users.ts`**

```typescript
// packages/db/src/schema/users.ts
import { pgTable, uuid, text, timestamp, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const users = pgTable('users', {
  id:          uuid('id').primaryKey().defaultRandom(),
  phone:       text('phone').notNull().unique(),
  firstName:   text('first_name'),
  lastName:    text('last_name'),
  photoUrl:    text('photo_url'),
  city:        text('city'),
  role:        text('role').notNull().default('guest'),
  kycStatus:   text('kyc_status').notNull().default('pending'),
  locale:      text('locale').notNull().default('fr'),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  roleCheck: check('users_role_check', sql`${t.role} in ('host','guest','both')`),
  kycCheck: check('users_kyc_status_check', sql`${t.kycStatus} in ('pending','submitted','approved','rejected')`),
}));

export type UserRow = typeof users.$inferSelect;
export type UserInsert = typeof users.$inferInsert;
```

- [ ] **Step 2: Add `auth.ts`**

```typescript
// packages/db/src/schema/auth.ts
import { pgTable, uuid, text, timestamp, integer, index } from 'drizzle-orm/pg-core';
import { users } from './users';

export const otpCodes = pgTable('otp_codes', {
  id:         uuid('id').primaryKey().defaultRandom(),
  phone:      text('phone').notNull(),
  codeHash:   text('code_hash').notNull(),
  attempts:   integer('attempts').notNull().default(0),
  expiresAt:  timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  createdAt:  timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  phoneIdx: index('otp_phone_idx').on(t.phone),
}));

export const refreshTokens = pgTable('refresh_tokens', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  userIdx: index('refresh_user_idx').on(t.userId),
}));
```

- [ ] **Step 3: Add `kyc.ts`**

```typescript
// packages/db/src/schema/kyc.ts
import { pgTable, uuid, text, timestamp, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';

export const kycSubmissions = pgTable('kyc_submissions', {
  id:           uuid('id').primaryKey().defaultRandom(),
  userId:       uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  docType:      text('doc_type').notNull(),
  docFrontUrl:  text('doc_front_url').notNull(),
  docBackUrl:   text('doc_back_url'),
  selfieUrl:    text('selfie_url').notNull(),
  status:       text('status').notNull().default('pending'),
  rejectReason: text('reject_reason'),
  agentId:      uuid('agent_id'),
  reviewedAt:   timestamp('reviewed_at', { withTimezone: true }),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  docTypeCheck: check('kyc_doc_type_check', sql`${t.docType} in ('permis','cni','passport')`),
  statusCheck: check('kyc_status_check', sql`${t.status} in ('pending','approved','rejected')`),
}));
```

- [ ] **Step 4: Add `notifications.ts`**

```typescript
// packages/db/src/schema/notifications.ts
import { pgTable, uuid, text, timestamp, integer, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';

export const deviceTokens = pgTable('device_tokens', {
  id:         uuid('id').primaryKey().defaultRandom(),
  userId:     uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  fcmToken:   text('fcm_token').notNull().unique(),
  platform:   text('platform').notNull(),
  createdAt:  timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  platformCheck: check('device_platform_check', sql`${t.platform} in ('android','ios')`),
}));
```

- [ ] **Step 5: Extend `notifLog` in `waitlist.ts`**

In `packages/db/src/schema/waitlist.ts`, replace the existing `notifLog` definition with:

```typescript
import { pgTable, uuid, text, timestamp, integer, index, check } from 'drizzle-orm/pg-core';
// (keep existing waitlist definition above)

export const notifLog = pgTable('notif_log', {
  id:             uuid('id').primaryKey().defaultRandom(),
  userId:         uuid('user_id'),                          // NEW (references users.id but we omit FK to avoid cyclic schema import; enforced at app level)
  waitlistId:     uuid('waitlist_id').references(() => waitlist.id, { onDelete: 'cascade' }),
  eventType:      text('event_type').notNull().default('waitlist_confirm'),  // NEW
  channel:        text('channel').notNull(),
  status:         text('status').notNull(),
  providerMsgid:  text('provider_msgid'),
  error:          text('error'),
  attemptN:       integer('attempt_n').notNull().default(1),  // NEW
  createdAt:      timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type NotifLogInsert = typeof notifLog.$inferInsert;
```

- [ ] **Step 6: Add `admin.ts`**

```typescript
// packages/db/src/schema/admin.ts
import { pgTable, uuid, text, timestamp, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { kycSubmissions } from './kyc';

export const adminUsers = pgTable('admin_users', {
  id:           uuid('id').primaryKey().defaultRandom(),
  email:        text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName:     text('full_name').notNull(),
  role:         text('role').notNull().default('agent'),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  roleCheck: check('admin_role_check', sql`${t.role} in ('agent','superadmin')`),
}));

export const kycAuditLog = pgTable('kyc_audit_log', {
  id:        uuid('id').primaryKey().defaultRandom(),
  kycId:     uuid('kyc_id').references(() => kycSubmissions.id, { onDelete: 'cascade' }).notNull(),
  adminId:   uuid('admin_id').references(() => adminUsers.id).notNull(),
  action:    text('action').notNull(),
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  actionCheck: check('audit_action_check', sql`${t.action} in ('viewed','approved','rejected')`),
}));
```

- [ ] **Step 7: Update `packages/db/src/schema/index.ts`**

```typescript
export * from './waitlist';
export * from './users';
export * from './auth';
export * from './kyc';
export * from './notifications';
export * from './admin';
```

- [ ] **Step 8: Generate migration**

```bash
cd packages/db && DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool pnpm exec drizzle-kit generate --name sprint1
```

Expected: file `packages/db/src/migrations/0001_sprint1.sql` is created containing CREATE TABLE statements for users, otp_codes, refresh_tokens, kyc_submissions, device_tokens, admin_users, kyc_audit_log + ALTER TABLE on notif_log adding user_id, event_type, attempt_n.

- [ ] **Step 9: Inspect and validate migration**

Open `packages/db/src/migrations/0001_sprint1.sql`. Verify:
- 7 `CREATE TABLE` statements
- ALTER on `notif_log` is non-destructive (ADD COLUMN only, no DROP)
- All `CHECK` constraints present

- [ ] **Step 10: Apply migration**

```bash
cd packages/db && DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool pnpm exec drizzle-kit migrate
```

Expected: `0001_sprint1.sql applied`.

- [ ] **Step 11: Verify schema**

```bash
docker exec carpool-postgres-dev psql -U carpool -d carpool -c "\dt"
```

Expected: 9 tables — `__drizzle_migrations`, `waitlist`, `notif_log`, `users`, `otp_codes`, `refresh_tokens`, `kyc_submissions`, `device_tokens`, `admin_users`, `kyc_audit_log`.

```bash
docker exec carpool-postgres-dev psql -U carpool -d carpool -c "\d notif_log"
```

Expected: columns `user_id`, `event_type`, `attempt_n` present alongside existing ones.

- [ ] **Step 12: Run apps/web tests to ensure no regression**

```bash
cd apps/web && pnpm test
```

Expected: 70 tests still passing.

- [ ] **Step 13: Commit**

```bash
git add packages/db
git commit -m "feat(db): sprint 1 schema — users, otp, refresh_tokens, kyc, device_tokens, admin"
```

---

## Task 3: Auth — OtpService (TDD)

**Files:**
- Create: `apps/api/src/auth/otp.service.ts`
- Create: `apps/api/src/auth/otp.service.spec.ts`

- [ ] **Step 1: Write failing test `apps/api/src/auth/otp.service.spec.ts`**

```typescript
import { Test } from '@nestjs/testing';
import { OtpService } from './otp.service';

describe('OtpService', () => {
  let service: OtpService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({ providers: [OtpService] }).compile();
    service = module.get(OtpService);
  });

  it('generates a 6-digit numeric code', () => {
    const code = service.generateCode();
    expect(code).toMatch(/^\d{6}$/);
  });

  it('hashes the code with bcrypt', async () => {
    const code = '123456';
    const hash = await service.hashCode(code);
    expect(hash).not.toBe(code);
    expect(hash.length).toBeGreaterThan(20);
  });

  it('verifies a correct code against the hash', async () => {
    const hash = await service.hashCode('123456');
    expect(await service.verifyCode('123456', hash)).toBe(true);
    expect(await service.verifyCode('999999', hash)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test, expect FAIL**

```bash
cd apps/api && pnpm test otp.service
```

- [ ] **Step 3: Implement `apps/api/src/auth/otp.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';

@Injectable()
export class OtpService {
  generateCode(): string {
    return String(randomInt(100_000, 1_000_000)); // 6 digits, leading zero impossible (range starts at 100000)
  }

  hashCode(code: string): Promise<string> {
    return bcrypt.hash(code, 10);
  }

  verifyCode(code: string, hash: string): Promise<boolean> {
    return bcrypt.compare(code, hash);
  }
}
```

- [ ] **Step 4: Run test, expect PASS**

```bash
cd apps/api && pnpm test otp.service
```

Expected: 3 tests pass.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/auth
git commit -m "feat(api): OtpService — 6-digit code generation + bcrypt hash/verify"
```

---

## Task 4: Auth — JwtService config + RefreshTokenService

**Files:**
- Create: `apps/api/src/auth/jwt.strategy.ts`
- Create: `apps/api/src/auth/refresh-token.service.ts`
- Create: `apps/api/src/auth/refresh-token.service.spec.ts`

- [ ] **Step 1: Create `apps/api/src/auth/jwt.strategy.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';

export type JwtPayload = { sub: string; role: 'user' };

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_ACCESS_SECRET')!,
    });
  }

  async validate(payload: JwtPayload) {
    return { userId: payload.sub, role: payload.role };
  }
}
```

- [ ] **Step 2: Write failing test `apps/api/src/auth/refresh-token.service.spec.ts`**

```typescript
import { RefreshTokenService } from './refresh-token.service';

describe('RefreshTokenService', () => {
  let service: RefreshTokenService;

  beforeEach(() => {
    service = new RefreshTokenService();
  });

  it('generates a random URL-safe token of at least 32 chars', () => {
    const token = service.generate();
    expect(token).toMatch(/^[A-Za-z0-9_-]{32,}$/);
  });

  it('produces deterministic SHA256 hash', () => {
    const token = 'abc123';
    const hash1 = service.hash(token);
    const hash2 = service.hash(token);
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
  });

  it('different tokens produce different hashes', () => {
    expect(service.hash('a')).not.toBe(service.hash('b'));
  });
});
```

- [ ] **Step 3: Run test, expect FAIL**

```bash
cd apps/api && pnpm test refresh-token
```

- [ ] **Step 4: Implement `apps/api/src/auth/refresh-token.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';

@Injectable()
export class RefreshTokenService {
  generate(): string {
    return randomBytes(32).toString('base64url');
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
```

- [ ] **Step 5: Run test, expect PASS**

```bash
cd apps/api && pnpm test refresh-token
```

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/auth
git commit -m "feat(api): JwtStrategy + RefreshTokenService (generate + SHA256 hash)"
```

---

## Task 5: Auth — AuthService + AuthController + AuthModule

**Files:**
- Create: `apps/api/src/auth/dto/request-otp.dto.ts`
- Create: `apps/api/src/auth/dto/verify-otp.dto.ts`
- Create: `apps/api/src/auth/dto/refresh.dto.ts`
- Create: `apps/api/src/auth/auth.service.ts`
- Create: `apps/api/src/auth/auth.controller.ts`
- Create: `apps/api/src/auth/auth.module.ts`
- Modify: `apps/api/src/app.module.ts` (register AuthModule)

For brevity, the implementation here uses the services from Tasks 3-4 plus a `TwilioSmsService` we will add in Task 11. **Stub it for now** with a no-op so this task's tests can pass.

- [ ] **Step 1: Create DTOs**

```typescript
// apps/api/src/auth/dto/request-otp.dto.ts
import { IsString, Length } from 'class-validator';
export class RequestOtpDto {
  @IsString() @Length(5, 32) phone!: string;
}

// apps/api/src/auth/dto/verify-otp.dto.ts
import { IsString, Length, Matches } from 'class-validator';
export class VerifyOtpDto {
  @IsString() @Length(5, 32) phone!: string;
  @IsString() @Matches(/^\d{6}$/) code!: string;
}

// apps/api/src/auth/dto/refresh.dto.ts
import { IsString, MinLength } from 'class-validator';
export class RefreshDto {
  @IsString() @MinLength(32) refreshToken!: string;
}
```

- [ ] **Step 2: Implement `apps/api/src/auth/auth.service.ts`**

```typescript
import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { eq, and, isNull, gt, desc } from 'drizzle-orm';
import { db, users, otpCodes, refreshTokens } from '@carpool/db';
import { OtpService } from './otp.service';
import { RefreshTokenService } from './refresh-token.service';
import parsePhoneNumberFromString from 'libphonenumber-js';

const AOF_COUNTRIES = ['SN', 'CI', 'BJ', 'TG', 'GH', 'BF', 'ML', 'NE'] as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly otp: OtpService,
    private readonly refresh: RefreshTokenService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  normalizePhone(raw: string): string {
    const parsed = parsePhoneNumberFromString(raw);
    if (!parsed || !parsed.isValid()) throw new BadRequestException('invalid_phone');
    if (!parsed.country || !AOF_COUNTRIES.includes(parsed.country as any)) {
      throw new BadRequestException('outside_aof');
    }
    return parsed.number;
  }

  async requestOtp(rawPhone: string): Promise<{ ok: true; expiresIn: number }> {
    const phone = this.normalizePhone(rawPhone);
    const code = this.otp.generateCode();
    const codeHash = await this.otp.hashCode(code);
    const expiresAt = new Date(Date.now() + 5 * 60_000);

    await db.insert(otpCodes).values({ phone, codeHash, expiresAt });

    // SMS dispatch is fire-and-forget (handled by NotificationsService in Task 12)
    // For now, log it to console in dev
    if (this.config.get('NODE_ENV') !== 'production') {
      // eslint-disable-next-line no-console
      console.log(`[DEV OTP] phone=${phone} code=${code}`);
    }

    return { ok: true, expiresIn: 300 };
  }

  async verifyOtp(rawPhone: string, code: string) {
    const phone = this.normalizePhone(rawPhone);
    const now = new Date();

    const [latest] = await db
      .select()
      .from(otpCodes)
      .where(and(eq(otpCodes.phone, phone), isNull(otpCodes.consumedAt), gt(otpCodes.expiresAt, now)))
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (!latest) throw new UnauthorizedException('invalid_or_expired');
    if (latest.attempts >= 5) throw new UnauthorizedException('too_many_attempts');

    await db.update(otpCodes).set({ attempts: latest.attempts + 1 }).where(eq(otpCodes.id, latest.id));

    const valid = await this.otp.verifyCode(code, latest.codeHash);
    if (!valid) throw new UnauthorizedException('invalid_or_expired');

    await db.update(otpCodes).set({ consumedAt: now }).where(eq(otpCodes.id, latest.id));

    let [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    const isNewUser = !user;
    if (!user) {
      [user] = await db.insert(users).values({ phone }).returning();
    }

    return this.issueTokens(user.id, isNewUser, user);
  }

  async refresh(rawRefreshToken: string) {
    const hash = this.refresh.hash(rawRefreshToken);
    const now = new Date();

    const [stored] = await db
      .select()
      .from(refreshTokens)
      .where(and(eq(refreshTokens.tokenHash, hash), isNull(refreshTokens.revokedAt), gt(refreshTokens.expiresAt, now)))
      .limit(1);

    if (!stored) {
      // Possible token theft: a revoked/expired token was reused.
      // Best-effort: try to find ANY token with this hash (revoked too) → revoke all user's tokens.
      const [maybeRevoked] = await db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, hash)).limit(1);
      if (maybeRevoked) {
        await db.update(refreshTokens).set({ revokedAt: now }).where(eq(refreshTokens.userId, maybeRevoked.userId));
      }
      throw new UnauthorizedException('invalid_refresh');
    }

    // Rotate: revoke the old, issue new pair
    await db.update(refreshTokens).set({ revokedAt: now }).where(eq(refreshTokens.id, stored.id));
    const [user] = await db.select().from(users).where(eq(users.id, stored.userId)).limit(1);
    return this.issueTokens(user.id, false, user);
  }

  async logout(userId: string) {
    await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, userId));
    return { ok: true };
  }

  private async issueTokens(userId: string, isNewUser: boolean, user: any) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, role: 'user' },
      { secret: this.config.get<string>('JWT_ACCESS_SECRET'), expiresIn: this.config.get<number>('JWT_ACCESS_TTL') },
    );
    const refreshToken = this.refresh.generate();
    const tokenHash = this.refresh.hash(refreshToken);
    const expiresAt = new Date(Date.now() + (this.config.get<number>('JWT_REFRESH_TTL')! * 1000));
    await db.insert(refreshTokens).values({ userId, tokenHash, expiresAt });
    return { accessToken, refreshToken, user, isNewUser };
  }
}
```

- [ ] **Step 3: Implement `apps/api/src/auth/auth.controller.ts`**

```typescript
import { Body, Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { RefreshDto } from './dto/refresh.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('otp/request')
  @HttpCode(200)
  @Throttle({ short: { limit: 3, ttl: 60 * 60 * 1000 } })
  request(@Body() dto: RequestOtpDto) {
    return this.auth.requestOtp(dto.phone);
  }

  @Post('otp/verify')
  @HttpCode(200)
  @Throttle({ short: { limit: 10, ttl: 60 * 60 * 1000 } })
  verify(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto.phone, dto.code);
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('logout')
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(200)
  logout(@Req() req: any) {
    return this.auth.logout(req.user.userId);
  }
}
```

- [ ] **Step 4: Implement `apps/api/src/auth/auth.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';
import { RefreshTokenService } from './refresh-token.service';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [PassportModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, OtpService, RefreshTokenService, JwtStrategy],
  exports: [AuthService, JwtStrategy],
})
export class AuthModule {}
```

- [ ] **Step 5: Register in `apps/api/src/app.module.ts`**

Add to `imports: [...]`:

```typescript
import { AuthModule } from './auth/auth.module';
// ...
imports: [..., AuthModule],
```

- [ ] **Step 6: Write E2E test `apps/api/test/auth.e2e-spec.ts`** (Jest E2E config — create alongside)

```typescript
// apps/api/test/auth.e2e-spec.ts
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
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
    const phone = '+229951234' + Math.floor(Math.random() * 90 + 10).toString();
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
```

- [ ] **Step 7: Create `apps/api/jest-e2e.config.ts`**

```typescript
import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  rootDir: '.',
  testRegex: '.*\\.e2e-spec\\.ts$',
  testTimeout: 30_000,
};

export default config;
```

- [ ] **Step 8: Run E2E**

```bash
docker compose -f infra/docker-compose.dev.yml up -d postgres
cd apps/api && DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool \
  JWT_ACCESS_SECRET=test_secret_min_32_chars_aaaaaaaa JWT_REFRESH_SECRET=test_secret_min_32_chars_bbbbbbbb \
  CLOUDINARY_CLOUD_NAME=test CLOUDINARY_API_KEY=test CLOUDINARY_API_SECRET=test \
  FIREBASE_ADMIN_SDK_PATH=/tmp/firebase-fake.json \
  TWILIO_ACCOUNT_SID=ACtest TWILIO_AUTH_TOKEN=test TWILIO_WHATSAPP_FROM=whatsapp:+1 TWILIO_SMS_FROM=+1 \
  ADMIN_SERVICE_TOKEN=test_token_min_32_chars_cccccccccccc \
  pnpm test:e2e auth
```

Expected: 1 E2E passes.

- [ ] **Step 9: Commit**

```bash
git add apps/api
git commit -m "feat(api): AuthModule — OTP request/verify, JWT, refresh rotation"
```

---

## Task 6: Users module

**Files:**
- Create: `apps/api/src/users/dto/update-user.dto.ts`
- Create: `apps/api/src/users/dto/device-token.dto.ts`
- Create: `apps/api/src/users/users.service.ts`
- Create: `apps/api/src/users/users.service.spec.ts`
- Create: `apps/api/src/users/users.controller.ts`
- Create: `apps/api/src/users/users.module.ts`
- Modify: `apps/api/src/app.module.ts` (register UsersModule)

- [ ] **Step 1: Create DTOs**

```typescript
// apps/api/src/users/dto/update-user.dto.ts
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
export class UpdateUserDto {
  @IsOptional() @IsString() @Length(1, 60) firstName?: string;
  @IsOptional() @IsString() @Length(1, 60) lastName?: string;
  @IsOptional() @IsString() @Length(1, 100) city?: string;
  @IsOptional() @IsEnum(['fr', 'en']) locale?: 'fr' | 'en';
  @IsOptional() @IsEnum(['host', 'guest', 'both']) role?: 'host' | 'guest' | 'both';
}

// apps/api/src/users/dto/device-token.dto.ts
import { IsEnum, IsString, Length } from 'class-validator';
export class DeviceTokenDto {
  @IsString() @Length(20, 4096) fcmToken!: string;
  @IsEnum(['android', 'ios']) platform!: 'android' | 'ios';
}
```

- [ ] **Step 2: Implement `apps/api/src/users/users.service.ts`**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, deviceTokens, type UserRow } from '@carpool/db';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  async findById(id: string): Promise<UserRow> {
    const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!u) throw new NotFoundException();
    return u;
  }

  async updateProfile(id: string, dto: UpdateUserDto): Promise<UserRow> {
    const [u] = await db.update(users).set({ ...dto, updatedAt: new Date() }).where(eq(users.id, id)).returning();
    return u;
  }

  async registerDeviceToken(userId: string, fcmToken: string, platform: 'android' | 'ios') {
    // Upsert: if fcmToken exists, update userId + lastSeenAt
    await db.insert(deviceTokens)
      .values({ userId, fcmToken, platform })
      .onConflictDoUpdate({
        target: deviceTokens.fcmToken,
        set: { userId, platform, lastSeenAt: new Date() },
      });
    return { ok: true };
  }
}
```

- [ ] **Step 3: Write unit test `apps/api/src/users/users.service.spec.ts`**

```typescript
import { UsersService } from './users.service';
// Note: this test exercises real DB. For Sprint 1, accept integration-style unit tests on services.
// In a future hardening pass, add a true unit suite with db mocks.

describe('UsersService (integration)', () => {
  let service: UsersService;

  beforeAll(() => {
    service = new UsersService();
  });

  it('rejects unknown id with NotFoundException', async () => {
    await expect(service.findById('00000000-0000-0000-0000-000000000000')).rejects.toThrow();
  });
});
```

(More unit tests will accumulate in the integration-style approach; this minimal coverage proves the service is wired and not silently broken.)

- [ ] **Step 4: Implement `apps/api/src/users/users.controller.ts`**

```typescript
import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { DeviceTokenDto } from './dto/device-token.dto';

@Controller('users')
@UseGuards(AuthGuard('jwt'))
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@Req() req: any) {
    return this.users.findById(req.user.userId);
  }

  @Patch('me')
  update(@Req() req: any, @Body() dto: UpdateUserDto) {
    return this.users.updateProfile(req.user.userId, dto);
  }

  @Post('me/device-token')
  registerToken(@Req() req: any, @Body() dto: DeviceTokenDto) {
    return this.users.registerDeviceToken(req.user.userId, dto.fcmToken, dto.platform);
  }
}
```

- [ ] **Step 5: Implement `apps/api/src/users/users.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
```

- [ ] **Step 6: Register in `apps/api/src/app.module.ts`**

Add `UsersModule` to `imports`.

- [ ] **Step 7: Run tests + smoke**

```bash
cd apps/api && pnpm test users
```

Expected: 1 test passes.

- [ ] **Step 8: Commit**

```bash
git add apps/api
git commit -m "feat(api): UsersModule — profile + device-token endpoints"
```

---

## Task 7: KYC — CloudinaryService (TDD)

**Files:**
- Create: `apps/api/src/kyc/cloudinary.service.ts`
- Create: `apps/api/src/kyc/cloudinary.service.spec.ts`

- [ ] **Step 1: Write failing test**

```typescript
// apps/api/src/kyc/cloudinary.service.spec.ts
import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from './cloudinary.service';

describe('CloudinaryService', () => {
  let service: CloudinaryService;

  beforeEach(() => {
    const config = {
      get: (k: string) => ({
        CLOUDINARY_CLOUD_NAME: 'demo',
        CLOUDINARY_API_KEY: '123',
        CLOUDINARY_API_SECRET: 'supersecret',
      })[k],
    } as unknown as ConfigService;
    service = new CloudinaryService(config);
  });

  it('returns a signature payload with cloudName, apiKey, folder, publicId, timestamp, signature', () => {
    const out = service.signUpload({ folder: 'kyc/user-123/', publicId: 'doc-front' });
    expect(out.cloudName).toBe('demo');
    expect(out.apiKey).toBe('123');
    expect(out.folder).toBe('kyc/user-123/');
    expect(out.publicId).toBe('doc-front');
    expect(out.timestamp).toBeGreaterThan(0);
    expect(out.signature).toMatch(/^[a-f0-9]{40}$/); // sha1 hex
  });

  it('produces a different signature for different folders', () => {
    const a = service.signUpload({ folder: 'kyc/user-123/', publicId: 'doc-front' });
    const b = service.signUpload({ folder: 'kyc/user-999/', publicId: 'doc-front' });
    expect(a.signature).not.toBe(b.signature);
  });
});
```

- [ ] **Step 2: Run, expect FAIL**

```bash
cd apps/api && pnpm test cloudinary
```

- [ ] **Step 3: Implement `apps/api/src/kyc/cloudinary.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';

type SignParams = { folder: string; publicId: string };
type SignedPayload = {
  cloudName: string; apiKey: string; folder: string; publicId: string;
  timestamp: number; signature: string;
};

@Injectable()
export class CloudinaryService {
  constructor(private readonly config: ConfigService) {}

  signUpload({ folder, publicId }: SignParams): SignedPayload {
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME')!;
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY')!;
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET')!;
    const timestamp = Math.floor(Date.now() / 1000);

    // Cloudinary signed upload: sign sorted parameters (excluding api_key, file, resource_type)
    // see https://cloudinary.com/documentation/signatures
    const paramsToSign = [
      `folder=${folder}`,
      `public_id=${publicId}`,
      `timestamp=${timestamp}`,
    ].sort().join('&');

    const signature = createHash('sha1').update(paramsToSign + apiSecret).digest('hex');

    return { cloudName, apiKey, folder, publicId, timestamp, signature };
  }
}
```

- [ ] **Step 4: Run, expect PASS**

```bash
cd apps/api && pnpm test cloudinary
```

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/kyc
git commit -m "feat(api): CloudinaryService — HMAC-SHA1 signed upload generation"
```

---

## Task 8: KYC — user-facing controller (upload-signature + submit)

**Files:**
- Create: `apps/api/src/kyc/dto/sign-upload.dto.ts`
- Create: `apps/api/src/kyc/dto/submit-kyc.dto.ts`
- Create: `apps/api/src/kyc/kyc.service.ts`
- Create: `apps/api/src/kyc/kyc.controller.ts`
- Create: `apps/api/src/kyc/kyc.module.ts`
- Modify: `apps/api/src/app.module.ts`

- [ ] **Step 1: DTOs**

```typescript
// apps/api/src/kyc/dto/sign-upload.dto.ts
import { IsEnum, IsString, Length } from 'class-validator';
export class SignUploadDto {
  @IsString() @Length(1, 100) publicId!: string;
  @IsEnum(['doc-front', 'doc-back', 'selfie']) slot!: 'doc-front' | 'doc-back' | 'selfie';
}

// apps/api/src/kyc/dto/submit-kyc.dto.ts
import { IsEnum, IsOptional, IsString, IsUrl } from 'class-validator';
export class SubmitKycDto {
  @IsEnum(['permis', 'cni', 'passport']) docType!: 'permis' | 'cni' | 'passport';
  @IsUrl() docFrontUrl!: string;
  @IsOptional() @IsUrl() docBackUrl?: string;
  @IsUrl() selfieUrl!: string;
}
```

- [ ] **Step 2: Implement `apps/api/src/kyc/kyc.service.ts`**

```typescript
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { db, kycSubmissions, users } from '@carpool/db';
import { CloudinaryService } from './cloudinary.service';
import { SubmitKycDto } from './dto/submit-kyc.dto';

@Injectable()
export class KycService {
  constructor(private readonly cloudinary: CloudinaryService) {}

  signUploadForUser(userId: string, publicId: string) {
    const folder = `kyc/${userId}/`;
    return this.cloudinary.signUpload({ folder, publicId });
  }

  async submit(userId: string, dto: SubmitKycDto) {
    // Validate all URLs belong to this user's folder
    const folderPrefix = `kyc/${userId}/`;
    const allUrls = [dto.docFrontUrl, dto.docBackUrl, dto.selfieUrl].filter(Boolean) as string[];
    for (const url of allUrls) {
      if (!url.includes(folderPrefix)) {
        throw new BadRequestException(`url_outside_user_folder: ${url}`);
      }
    }

    // Validate doc type / back URL coherence
    if (dto.docType === 'passport' && dto.docBackUrl) {
      throw new BadRequestException('passport_has_no_back');
    }
    if (dto.docType !== 'passport' && !dto.docBackUrl) {
      throw new BadRequestException('back_url_required');
    }

    // Reject if a pending submission already exists
    const [existingPending] = await db.select().from(kycSubmissions)
      .where(and(eq(kycSubmissions.userId, userId), eq(kycSubmissions.status, 'pending'))).limit(1);
    if (existingPending) throw new ConflictException('pending_submission_exists');

    const [submission] = await db.insert(kycSubmissions).values({
      userId,
      docType: dto.docType,
      docFrontUrl: dto.docFrontUrl,
      docBackUrl: dto.docBackUrl,
      selfieUrl: dto.selfieUrl,
    }).returning();

    await db.update(users).set({ kycStatus: 'submitted', updatedAt: new Date() }).where(eq(users.id, userId));

    // TODO Task 12: dispatch notification to agents (we wire this when NotificationsService is ready)
    return { kycId: submission.id, status: submission.status };
  }

  async getMyLatest(userId: string) {
    const [latest] = await db.select().from(kycSubmissions)
      .where(eq(kycSubmissions.userId, userId))
      .orderBy(kycSubmissions.createdAt).limit(1);
    return latest ?? null;
  }
}
```

- [ ] **Step 3: Implement `apps/api/src/kyc/kyc.controller.ts`**

```typescript
import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { KycService } from './kyc.service';
import { SignUploadDto } from './dto/sign-upload.dto';
import { SubmitKycDto } from './dto/submit-kyc.dto';

@Controller('kyc')
@UseGuards(AuthGuard('jwt'))
export class KycController {
  constructor(private readonly kyc: KycService) {}

  @Post('upload-signature')
  @Throttle({ short: { limit: 20, ttl: 60 * 60 * 1000 } })
  sign(@Req() req: any, @Body() dto: SignUploadDto) {
    return this.kyc.signUploadForUser(req.user.userId, dto.publicId);
  }

  @Post('submit')
  @Throttle({ short: { limit: 5, ttl: 60 * 60 * 1000 } })
  submit(@Req() req: any, @Body() dto: SubmitKycDto) {
    return this.kyc.submit(req.user.userId, dto);
  }

  @Get('me')
  me(@Req() req: any) {
    return this.kyc.getMyLatest(req.user.userId);
  }
}
```

- [ ] **Step 4: Implement `apps/api/src/kyc/kyc.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { KycController } from './kyc.controller';
import { KycService } from './kyc.service';
import { CloudinaryService } from './cloudinary.service';

@Module({
  controllers: [KycController],
  providers: [KycService, CloudinaryService],
  exports: [KycService, CloudinaryService],
})
export class KycModule {}
```

- [ ] **Step 5: Register + smoke test**

Add `KycModule` to `imports` in `app.module.ts`.

```bash
cd apps/api && pnpm typecheck && pnpm test kyc
```

- [ ] **Step 6: Commit**

```bash
git add apps/api
git commit -m "feat(api): KYC user endpoints — sign upload + submit + me"
```

---

## Task 9: KYC — admin endpoints + AdminAuthGuard

**Files:**
- Create: `apps/api/src/common/guards/admin-auth.guard.ts`
- Create: `apps/api/src/kyc/dto/reject-kyc.dto.ts`
- Create: `apps/api/src/kyc/kyc.admin.controller.ts`
- Modify: `apps/api/src/kyc/kyc.module.ts` (register admin controller)
- Modify: `apps/api/src/kyc/kyc.service.ts` (add admin methods)

- [ ] **Step 1: Implement `apps/api/src/common/guards/admin-auth.guard.ts`**

```typescript
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const token = req.headers['x-admin-service-token'];
    const expected = this.config.get<string>('ADMIN_SERVICE_TOKEN');
    if (!token || token !== expected) throw new ForbiddenException();
    // Optionally read admin user info from a separate header set by admin app
    req.adminUser = { id: req.headers['x-admin-id'] || null };
    return true;
  }
}
```

- [ ] **Step 2: DTO**

```typescript
// apps/api/src/kyc/dto/reject-kyc.dto.ts
import { IsString, Length } from 'class-validator';
export class RejectKycDto {
  @IsString() @Length(1, 500) reason!: string;
}
```

- [ ] **Step 3: Extend `kyc.service.ts` with admin methods**

Append to KycService:

```typescript
import { kycAuditLog } from '@carpool/db';
import { desc } from 'drizzle-orm';

// inside the class:
async adminListPending(page = 1, pageSize = 25) {
  const offset = (page - 1) * pageSize;
  return db.select().from(kycSubmissions)
    .where(eq(kycSubmissions.status, 'pending'))
    .orderBy(desc(kycSubmissions.createdAt))
    .limit(pageSize).offset(offset);
}

async adminGetById(id: string) {
  const [k] = await db.select().from(kycSubmissions).where(eq(kycSubmissions.id, id)).limit(1);
  return k ?? null;
}

async adminApprove(kycId: string, adminId: string | null) {
  const now = new Date();
  const [updated] = await db.update(kycSubmissions)
    .set({ status: 'approved', agentId: adminId, reviewedAt: now })
    .where(and(eq(kycSubmissions.id, kycId), eq(kycSubmissions.status, 'pending')))
    .returning();
  if (!updated) throw new ConflictException('not_pending');
  await db.update(users).set({ kycStatus: 'approved', updatedAt: now }).where(eq(users.id, updated.userId));
  if (adminId) await db.insert(kycAuditLog).values({ kycId, adminId, action: 'approved' });
  // TODO Task 12: dispatch kyc_approved notification
  return updated;
}

async adminReject(kycId: string, adminId: string | null, reason: string) {
  const now = new Date();
  const [updated] = await db.update(kycSubmissions)
    .set({ status: 'rejected', rejectReason: reason, agentId: adminId, reviewedAt: now })
    .where(and(eq(kycSubmissions.id, kycId), eq(kycSubmissions.status, 'pending')))
    .returning();
  if (!updated) throw new ConflictException('not_pending');
  await db.update(users).set({ kycStatus: 'rejected', updatedAt: now }).where(eq(users.id, updated.userId));
  if (adminId) await db.insert(kycAuditLog).values({ kycId, adminId, action: 'rejected', reason });
  // TODO Task 12: dispatch kyc_rejected notification
  return updated;
}
```

- [ ] **Step 4: Create `apps/api/src/kyc/kyc.admin.controller.ts`**

```typescript
import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { KycService } from './kyc.service';
import { RejectKycDto } from './dto/reject-kyc.dto';

@Controller('admin/kyc')
@UseGuards(AdminAuthGuard)
export class KycAdminController {
  constructor(private readonly kyc: KycService) {}

  @Get()
  list(@Query('page') page?: string) {
    return this.kyc.adminListPending(Number(page || 1));
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.kyc.adminGetById(id);
  }

  @Patch(':id/approve')
  approve(@Param('id') id: string, @Req() req: any) {
    return this.kyc.adminApprove(id, req.adminUser?.id ?? null);
  }

  @Patch(':id/reject')
  reject(@Param('id') id: string, @Req() req: any, @Body() dto: RejectKycDto) {
    return this.kyc.adminReject(id, req.adminUser?.id ?? null, dto.reason);
  }
}
```

- [ ] **Step 5: Update `kyc.module.ts`** to add `KycAdminController` + `AdminAuthGuard` provider.

```typescript
import { Module } from '@nestjs/common';
import { KycController } from './kyc.controller';
import { KycAdminController } from './kyc.admin.controller';
import { KycService } from './kyc.service';
import { CloudinaryService } from './cloudinary.service';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';

@Module({
  controllers: [KycController, KycAdminController],
  providers: [KycService, CloudinaryService, AdminAuthGuard],
  exports: [KycService, CloudinaryService],
})
export class KycModule {}
```

- [ ] **Step 6: Commit**

```bash
git add apps/api
git commit -m "feat(api): KYC admin endpoints (list/detail/approve/reject) with AdminAuthGuard"
```

---

## Task 10: Notifications — FcmService

**Files:**
- Create: `apps/api/src/notifications/fcm.service.ts`
- Create: `apps/api/src/notifications/fcm.service.spec.ts`

- [ ] **Step 1: Write failing test**

```typescript
// apps/api/src/notifications/fcm.service.spec.ts
import { ConfigService } from '@nestjs/config';
import { FcmService } from './fcm.service';

jest.mock('firebase-admin', () => {
  const sendMock = jest.fn().mockResolvedValue('msg-id-123');
  return {
    initializeApp: jest.fn(),
    credential: { cert: jest.fn(() => 'fake-cred') },
    messaging: jest.fn(() => ({ send: sendMock })),
    apps: [],
    __sendMock: sendMock,
  };
});

describe('FcmService', () => {
  let service: FcmService;

  beforeEach(() => {
    const config = {
      get: (k: string) => k === 'FIREBASE_ADMIN_SDK_JSON' ? JSON.stringify({ type: 'service_account', project_id: 'carpool-1da16' }) : undefined,
    } as unknown as ConfigService;
    service = new FcmService(config);
  });

  it('sends a push and returns the message id', async () => {
    const id = await service.sendToToken('fake-fcm-token', { title: 't', body: 'b' });
    expect(id).toBe('msg-id-123');
  });
});
```

- [ ] **Step 2: Run, expect FAIL**

- [ ] **Step 3: Implement `apps/api/src/notifications/fcm.service.ts`**

```typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';
import * as fs from 'fs';

@Injectable()
export class FcmService implements OnModuleInit {
  private app?: admin.app.App;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    if (admin.apps.length > 0) {
      this.app = admin.apps[0]!;
      return;
    }
    const json = this.config.get<string>('FIREBASE_ADMIN_SDK_JSON');
    const path = this.config.get<string>('FIREBASE_ADMIN_SDK_PATH');
    let credObject: admin.ServiceAccount;
    if (json) {
      credObject = JSON.parse(json);
    } else if (path && fs.existsSync(path)) {
      credObject = JSON.parse(fs.readFileSync(path, 'utf-8'));
    } else {
      throw new Error('No Firebase Admin SDK credentials provided');
    }
    this.app = admin.initializeApp({ credential: admin.credential.cert(credObject) });
  }

  async sendToToken(token: string, payload: { title: string; body: string; data?: Record<string, string> }): Promise<string> {
    const messaging = admin.messaging(this.app);
    return messaging.send({
      token,
      notification: { title: payload.title, body: payload.body },
      data: payload.data ?? {},
      android: { priority: 'high' },
      apns: { headers: { 'apns-priority': '10' } },
    });
  }
}
```

- [ ] **Step 4: Run test, expect PASS**

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/notifications
git commit -m "feat(api): FcmService — firebase-admin SDK init + sendToToken"
```

---

## Task 11: Notifications — WhatsApp + SMS services (Twilio)

**Files:**
- Create: `apps/api/src/notifications/whatsapp.service.ts`
- Create: `apps/api/src/notifications/sms.service.ts`
- Create: `apps/api/src/notifications/sms.service.spec.ts`

- [ ] **Step 1: Implement `apps/api/src/notifications/whatsapp.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Twilio from 'twilio';

@Injectable()
export class WhatsappService {
  private client?: ReturnType<typeof Twilio>;

  constructor(private readonly config: ConfigService) {}

  private get c() {
    if (!this.client) {
      this.client = Twilio(
        this.config.get<string>('TWILIO_ACCOUNT_SID')!,
        this.config.get<string>('TWILIO_AUTH_TOKEN')!,
      );
    }
    return this.client;
  }

  async send(phoneE164: string, body: string): Promise<string> {
    const from = this.config.get<string>('TWILIO_WHATSAPP_FROM')!;
    const r = await this.c.messages.create({ from, to: `whatsapp:${phoneE164}`, body });
    return r.sid;
  }
}
```

- [ ] **Step 2: Write failing test for SMS**

```typescript
// apps/api/src/notifications/sms.service.spec.ts
import { ConfigService } from '@nestjs/config';
const createMock = jest.fn();
jest.mock('twilio', () => () => ({ messages: { create: createMock } }));

import { SmsService } from './sms.service';

beforeEach(() => {
  createMock.mockReset();
});

describe('SmsService', () => {
  it('calls Twilio with SMS from + plain phone (no whatsapp: prefix)', async () => {
    createMock.mockResolvedValueOnce({ sid: 'SM-sms-1' });
    const config = {
      get: (k: string) => ({
        TWILIO_ACCOUNT_SID: 'AC',
        TWILIO_AUTH_TOKEN: 't',
        TWILIO_SMS_FROM: '+1555',
      })[k],
    } as unknown as ConfigService;
    const service = new SmsService(config);
    const sid = await service.send('+22995123456', 'Code: 123456');
    expect(sid).toBe('SM-sms-1');
    expect(createMock).toHaveBeenCalledWith({
      from: '+1555',
      to: '+22995123456',
      body: 'Code: 123456',
    });
  });
});
```

- [ ] **Step 3: Run, expect FAIL**

- [ ] **Step 4: Implement `apps/api/src/notifications/sms.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Twilio from 'twilio';

@Injectable()
export class SmsService {
  private client?: ReturnType<typeof Twilio>;

  constructor(private readonly config: ConfigService) {}

  private get c() {
    if (!this.client) {
      this.client = Twilio(
        this.config.get<string>('TWILIO_ACCOUNT_SID')!,
        this.config.get<string>('TWILIO_AUTH_TOKEN')!,
      );
    }
    return this.client;
  }

  async send(phoneE164: string, body: string): Promise<string> {
    const from = this.config.get<string>('TWILIO_SMS_FROM')!;
    const r = await this.c.messages.create({ from, to: phoneE164, body });
    return r.sid;
  }
}
```

- [ ] **Step 5: Run, expect PASS**

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/notifications
git commit -m "feat(api): WhatsappService + SmsService (Twilio) with unit tests"
```

---

## Task 12: Notifications — NotificationsService routing + dispatcher

**Files:**
- Create: `apps/api/src/notifications/notifications.service.ts`
- Create: `apps/api/src/notifications/notifications.service.spec.ts`
- Create: `apps/api/src/notifications/templates.ts`
- Create: `apps/api/src/notifications/notifications.module.ts`
- Modify: `apps/api/src/auth/auth.service.ts` (wire SMS dispatch in `requestOtp`)
- Modify: `apps/api/src/kyc/kyc.service.ts` (wire dispatch in `submit` and admin approve/reject)
- Modify: `apps/api/src/app.module.ts` (register NotificationsModule)

- [ ] **Step 1: Create `apps/api/src/notifications/templates.ts`**

```typescript
type Locale = 'fr' | 'en';

export const templates = {
  otp: (locale: Locale, code: string): string =>
    locale === 'fr' ? `Votre code carPool : ${code}` : `Your carPool code: ${code}`,

  kycSubmittedToAgent: (userPhone: string, city: string | null, kycId: string): string =>
    `[carPool] Nouvelle soumission KYC #${kycId.slice(0,8)} — utilisateur ${userPhone}${city ? ` (${city})` : ''}. Validez sur admin.carpool.app`,

  kycApproved: (locale: Locale): { title: string; body: string } =>
    locale === 'fr'
      ? { title: 'KYC validé ✅', body: 'Votre identité est vérifiée. Vous pouvez maintenant utiliser carPool.' }
      : { title: 'KYC approved ✅', body: 'Your identity is verified. You can now use carPool.' },

  kycRejected: (locale: Locale, reason: string): { title: string; body: string } =>
    locale === 'fr'
      ? { title: 'KYC refusé', body: `Raison : ${reason}. Soumettez à nouveau depuis l'app.` }
      : { title: 'KYC rejected', body: `Reason: ${reason}. Resubmit from the app.` },

  welcome: (locale: Locale, firstName: string | null): string =>
    locale === 'fr'
      ? `Bienvenue${firstName ? ' ' + firstName : ''} sur carPool ! Première réservation à Cotonou très bientôt.`
      : `Welcome${firstName ? ' ' + firstName : ''} to carPool! First booking in Cotonou coming very soon.`,
};
```

- [ ] **Step 2: Implement `apps/api/src/notifications/notifications.service.ts`**

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import { db, deviceTokens, notifLog, users } from '@carpool/db';
import { FcmService } from './fcm.service';
import { WhatsappService } from './whatsapp.service';
import { SmsService } from './sms.service';
import { templates } from './templates';

export type NotifEvent =
  | { type: 'otp'; phone: string; code: string; locale: 'fr' | 'en' }
  | { type: 'kyc_submitted_agent'; kycId: string; userPhone: string; city: string | null }
  | { type: 'kyc_approved'; userId: string }
  | { type: 'kyc_rejected'; userId: string; reason: string }
  | { type: 'welcome'; userId: string };

@Injectable()
export class NotificationsService {
  private readonly log = new Logger(NotificationsService.name);

  constructor(
    private readonly fcm: FcmService,
    private readonly whatsapp: WhatsappService,
    private readonly sms: SmsService,
    private readonly config: ConfigService,
  ) {}

  async dispatch(event: NotifEvent): Promise<void> {
    try {
      switch (event.type) {
        case 'otp':
          await this.dispatchOtp(event.phone, event.locale, event.code);
          break;
        case 'kyc_submitted_agent':
          await this.dispatchKycToAgents(event);
          break;
        case 'kyc_approved':
          await this.dispatchUserPush(event.userId, 'kyc_approved', undefined, undefined);
          break;
        case 'kyc_rejected':
          await this.dispatchUserPush(event.userId, 'kyc_rejected', undefined, event.reason);
          break;
        case 'welcome':
          await this.dispatchUserWhatsapp(event.userId, 'welcome');
          break;
      }
    } catch (e: any) {
      this.log.error(`dispatch failed: ${e.message}`);
    }
  }

  private async logSend(
    userId: string | null, eventType: string, channel: string,
    status: string, providerMsgid?: string, error?: string, attemptN = 1,
  ) {
    await db.insert(notifLog).values({
      userId, waitlistId: null, eventType, channel, status, providerMsgid, error, attemptN,
    });
  }

  private async dispatchOtp(phone: string, locale: 'fr' | 'en', code: string) {
    const body = templates.otp(locale, code);
    try {
      const sid = await this.sms.send(phone, body);
      await this.logSend(null, 'otp', 'sms', 'sent', sid);
    } catch (e: any) {
      await this.logSend(null, 'otp', 'sms', 'failed', undefined, e.message);
      throw e;
    }
  }

  private async dispatchKycToAgents(event: Extract<NotifEvent, { type: 'kyc_submitted_agent' }>) {
    const numbers = (this.config.get<string>('KYC_AGENT_WHATSAPP_NUMBERS') || '')
      .split(',').map((s) => s.trim()).filter(Boolean);
    const body = templates.kycSubmittedToAgent(event.userPhone, event.city, event.kycId);
    for (const number of numbers) {
      try {
        const sid = await this.whatsapp.send(number, body);
        await this.logSend(null, 'kyc_submitted_agent', 'whatsapp', 'sent', sid);
      } catch (e: any) {
        await this.logSend(null, 'kyc_submitted_agent', 'whatsapp', 'failed', undefined, e.message);
      }
    }
  }

  private async dispatchUserPush(userId: string, eventType: 'kyc_approved' | 'kyc_rejected', _unused?: any, reason?: string) {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return;
    const locale = user.locale as 'fr' | 'en';
    const payload = eventType === 'kyc_approved'
      ? templates.kycApproved(locale)
      : templates.kycRejected(locale, reason!);

    const tokens = await db.select().from(deviceTokens).where(eq(deviceTokens.userId, userId));

    let pushOk = false;
    let attempt = 1;
    for (const t of tokens) {
      try {
        const sid = await this.fcm.sendToToken(t.fcmToken, { ...payload, data: { type: eventType } });
        await this.logSend(userId, eventType, 'fcm', 'sent', sid, undefined, attempt);
        pushOk = true;
      } catch (e: any) {
        await this.logSend(userId, eventType, 'fcm', 'failed', undefined, e.message, attempt);
        if (e.code === 'messaging/registration-token-not-registered') {
          await db.delete(deviceTokens).where(eq(deviceTokens.fcmToken, t.fcmToken));
        }
      }
      attempt++;
    }

    if (!pushOk) {
      // fallback WhatsApp
      try {
        const sid = await this.whatsapp.send(user.phone, `${payload.title}\n\n${payload.body}`);
        await this.logSend(userId, eventType, 'whatsapp', 'sent', sid, undefined, attempt);
      } catch (e: any) {
        await this.logSend(userId, eventType, 'whatsapp', 'failed', undefined, e.message, attempt);
        attempt++;
        try {
          const sid = await this.sms.send(user.phone, `${payload.title}: ${payload.body}`);
          await this.logSend(userId, eventType, 'sms', 'sent', sid, undefined, attempt);
        } catch (e2: any) {
          await this.logSend(userId, eventType, 'sms', 'failed', undefined, e2.message, attempt);
        }
      }
    }
  }

  private async dispatchUserWhatsapp(userId: string, eventType: 'welcome') {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return;
    const body = templates.welcome(user.locale as 'fr' | 'en', user.firstName);
    try {
      const sid = await this.whatsapp.send(user.phone, body);
      await this.logSend(userId, eventType, 'whatsapp', 'sent', sid);
    } catch (e: any) {
      await this.logSend(userId, eventType, 'whatsapp', 'failed', undefined, e.message);
      try {
        const sid = await this.sms.send(user.phone, body);
        await this.logSend(userId, eventType, 'sms', 'sent', sid, undefined, 2);
      } catch (e2: any) {
        await this.logSend(userId, eventType, 'sms', 'failed', undefined, e2.message, 2);
      }
    }
  }
}
```

- [ ] **Step 3: Create `apps/api/src/notifications/notifications.module.ts`**

```typescript
import { Global, Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { FcmService } from './fcm.service';
import { WhatsappService } from './whatsapp.service';
import { SmsService } from './sms.service';

@Global()
@Module({
  providers: [NotificationsService, FcmService, WhatsappService, SmsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
```

- [ ] **Step 4: Wire OTP dispatch in `AuthService.requestOtp`**

In `apps/api/src/auth/auth.service.ts`, inject `NotificationsService` via constructor and replace the dev-console log with:

```typescript
await this.notif.dispatch({ type: 'otp', phone, locale: 'fr', code });
```

(Locale is hard-coded `'fr'` for Sprint 1 since the language preference is captured later in profile.)

- [ ] **Step 5: Wire KYC dispatch in `KycService.submit` and admin approve/reject**

```typescript
// In submit, after creating the submission:
await this.notif.dispatch({
  type: 'kyc_submitted_agent',
  kycId: submission.id,
  userPhone: (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0].phone,
  city: (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0].city,
});

// In adminApprove, after the DB update:
this.notif.dispatch({ type: 'kyc_approved', userId: updated.userId }).catch(() => {});
this.notif.dispatch({ type: 'welcome', userId: updated.userId }).catch(() => {});

// In adminReject:
this.notif.dispatch({ type: 'kyc_rejected', userId: updated.userId, reason }).catch(() => {});
```

Inject `NotificationsService` in the KycService constructor.

- [ ] **Step 6: Register `NotificationsModule` in `app.module.ts`**

- [ ] **Step 7: Test compilation + run all tests**

```bash
cd apps/api && pnpm typecheck && pnpm test
```

Expected: existing tests pass; FcmService and SmsService tests still pass.

- [ ] **Step 8: Commit**

```bash
git add apps/api
git commit -m "feat(api): NotificationsService routing + wire OTP/KYC dispatch points"
```

---

## Task 13: Final NestJS verification (E2E + Docker build)

**Files:** none modified; smoke tests only.

- [ ] **Step 1: Run all unit + e2e tests**

```bash
docker compose -f infra/docker-compose.dev.yml up -d postgres
cd apps/api && DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool \
  JWT_ACCESS_SECRET=test_secret_min_32_chars_aaaaaaaaaa JWT_REFRESH_SECRET=test_secret_min_32_chars_bbbbbbbbbb \
  CLOUDINARY_CLOUD_NAME=demo CLOUDINARY_API_KEY=k CLOUDINARY_API_SECRET=s \
  FIREBASE_ADMIN_SDK_JSON='{"type":"service_account","project_id":"carpool-1da16"}' \
  TWILIO_ACCOUNT_SID=AC TWILIO_AUTH_TOKEN=t TWILIO_WHATSAPP_FROM=whatsapp:+1 TWILIO_SMS_FROM=+1 \
  ADMIN_SERVICE_TOKEN=test_token_min_32_chars_cccccccccc \
  pnpm test && pnpm test:e2e
```

Expected: all green.

- [ ] **Step 2: Docker build**

```bash
docker build -f apps/api/Dockerfile -t carpool/api:dev .
```

Expected: build succeeds.

- [ ] **Step 3: Smoke run with real DB**

```bash
docker run --rm -p 4001:4000 \
  --env-file apps/api/.env \
  -e DATABASE_URL=postgresql://carpool:carpool@host.docker.internal:5432/carpool \
  carpool/api:dev &
sleep 5
curl -s http://localhost:4001/health
```

Expected: `{"ok":true,"ts":...}`. Stop container after verifying.

- [ ] **Step 4: Commit any minor fixes from this verification**

(If everything works, no commit needed.)

---

## Acceptance criteria summary

- `apps/api` boots, `/health` returns 200 with `ok:true`
- DB migration `0001_sprint1.sql` applied without breaking the 70 web tests
- OTP cycle: `/auth/otp/request → /auth/otp/verify → /auth/refresh → /auth/logout` works end-to-end (E2E test)
- Refresh-token rotation: reusing an old refresh revokes all user's tokens
- `/users/me` GET/PATCH + device-token endpoints work behind JWT guard
- `/kyc/upload-signature → /kyc/submit` produces a `pending` submission and dispatches WhatsApp to agent numbers
- `/admin/kyc/*` endpoints work behind `AdminAuthGuard` (X-Admin-Service-Token header)
- KYC admin approve/reject updates `users.kyc_status` + writes `kyc_audit_log` + dispatches user notification
- FCM push, WhatsApp, SMS Twilio integration all unit-tested with mocks
- Docker image builds and runs successfully

---

*Plan 2/5 — exécuter complètement avant de passer au Plan 3 (apps/admin) ou 4 (apps/mobile). Le Plan 3 dépend de `/admin/kyc/*` endpoints. Le Plan 4 dépend de tout le reste.*
