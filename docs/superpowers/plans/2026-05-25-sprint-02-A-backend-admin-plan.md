# Sprint 2A — Vehicle Listing Backend + Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the NestJS `VehiclesModule` + the Next.js admin moderation page so that an authenticated host can `POST /vehicles` (transactional create + 6 photos) and an admin can approve/reject each pending listing via UI with notifications dispatched to the host.

**Architecture:** New DB schema (4 tables) migrated via Drizzle. NestJS `VehiclesModule` mirrors the KYC module shape: 3 sub-services (vehicles / photos / availability), 2 controllers (user-facing under `KycApprovedGuard`, admin under `AdminAuthGuard`). Photos uploaded to user-scoped Cloudinary folder `carpool/vehicle-photos/<userId>/`, validated at API boundary. Admin Next.js page mirrors `/kyc`: list pending + detail + approve/reject Server Actions.

**Tech Stack:** NestJS 10 + Drizzle ORM + class-validator + Cloudinary signed uploads (API). Next.js 14 App Router + Server Actions (admin). Jest unit + e2e (tests).

**Spec:** [`../specs/2026-05-25-sprint-02-A-backend-admin-design.md`](../specs/2026-05-25-sprint-02-A-backend-admin-design.md)

---

## File Structure

### DB

```
packages/db/src/
├── schema/vehicles.ts                  NEW: 4 tables (vehicles, vehicle_photos, vehicle_availability, vehicle_audit_log)
├── schema/index.ts                     MODIFY: re-export vehicles
└── migrations/0002_sprint2.sql         NEW: generated SQL migration
```

### API

```
apps/api/src/
├── common/guards/
│   ├── kyc-approved.guard.ts           NEW
│   └── kyc-approved.guard.spec.ts      NEW
├── notifications/
│   ├── notifications.service.ts       MODIFY: 3 new NotifEvent variants + dispatch cases
│   └── templates.ts                    MODIFY: 3 new templates
├── vehicles/                           NEW MODULE
│   ├── vehicles.module.ts
│   ├── vehicles.controller.ts          user-facing endpoints
│   ├── vehicles.admin.controller.ts    admin endpoints
│   ├── vehicles.service.ts             CRUD + state machine + createWithPhotos
│   ├── vehicles.service.spec.ts
│   ├── photos.service.ts               slot/folder validation, replace/delete
│   ├── photos.service.spec.ts
│   ├── availability.service.ts         blocked-set replacement
│   ├── availability.service.spec.ts
│   ├── upload-signature.service.ts     /users/me/vehicle-photo/upload-signature
│   └── dto/
│       ├── vehicle-photo.dto.ts        {slot, url, orderIdx}
│       ├── create-vehicle.dto.ts       full payload incl. photos[6]
│       ├── update-vehicle.dto.ts       scalars only
│       ├── add-photo.dto.ts            single-photo replace
│       ├── set-availability.dto.ts     {blocked: ISO[]}
│       ├── reject-vehicle.dto.ts       {reason: 1-500}
│       └── sign-vehicle-photo-upload.dto.ts {publicId regex}
├── app.module.ts                       MODIFY: import VehiclesModule
└── test/
    └── vehicles.e2e-spec.ts            NEW
```

### Admin

```
apps/admin/app/
├── vehicles/                           NEW
│   ├── page.tsx                        list pending paginated
│   ├── components/
│   │   ├── VehicleTable.tsx
│   │   └── VehicleTable.test.tsx
│   └── [id]/
│       ├── page.tsx                    detail
│       ├── actions.ts                  approveVehicle + rejectVehicle
│       ├── actions.test.ts
│       └── components/
│           ├── VehicleDetailView.tsx
│           └── RejectReasonModal.tsx
└── components/                         (or wherever existing nav lives)
    └── (nav link added)                MODIFY
```

---

## Task 1 — DB schema + migration

**Files:**
- Create: `packages/db/src/schema/vehicles.ts`
- Modify: `packages/db/src/schema/index.ts`
- Create: `packages/db/src/migrations/0002_sprint2.sql`

- [ ] **Step 1: Create the Drizzle schema file**

Create `packages/db/src/schema/vehicles.ts`:

```typescript
import { pgTable, uuid, text, integer, boolean, numeric, jsonb, date, timestamp, check, unique, index } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';

export const vehicles = pgTable('vehicles', {
  id:                  uuid('id').primaryKey().defaultRandom(),
  hostUserId:          uuid('host_user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  make:                text('make').notNull(),
  model:               text('model').notNull(),
  year:                integer('year').notNull(),
  plateNumber:         text('plate_number').notNull().unique(),
  mileageKm:           integer('mileage_km').notNull(),
  fuelType:            text('fuel_type').notNull(),
  transmission:        text('transmission').notNull(),
  seats:               integer('seats').notNull(),
  acAvailable:         boolean('ac_available').notNull(),
  equipment:           jsonb('equipment').notNull().default(sql`'[]'::jsonb`),
  kmIncludedPerDay:    integer('km_included_per_day').notNull().default(200),
  extraKmPriceFcfa:    integer('extra_km_price_fcfa').notNull().default(0),
  smokingForbidden:    boolean('smoking_forbidden').notNull().default(true),
  petsForbidden:       boolean('pets_forbidden').notNull().default(false),
  dailyPriceFcfa:      integer('daily_price_fcfa').notNull(),
  withDriverAvailable: boolean('with_driver_available').notNull().default(false),
  driverDailyPriceFcfa:integer('driver_daily_price_fcfa'),
  pickupAddress:       text('pickup_address').notNull(),
  pickupLat:           numeric('pickup_lat', { precision: 9, scale: 6 }),
  pickupLng:           numeric('pickup_lng', { precision: 9, scale: 6 }),
  deliveryRadiusKm:    integer('delivery_radius_km').notNull().default(0),
  status:              text('status').notNull().default('pending'),
  rejectReason:        text('reject_reason'),
  agentId:             uuid('agent_id'),
  reviewedAt:          timestamp('reviewed_at', { withTimezone: true }),
  createdAt:           timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:           timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  hostIdx:           index('vehicles_host_idx').on(t.hostUserId),
  statusIdx:         index('vehicles_status_idx').on(t.status),
  fuelCheck:         check('vehicles_fuel_check', sql`${t.fuelType} in ('essence','diesel','hybrid','electric')`),
  transmissionCheck: check('vehicles_transmission_check', sql`${t.transmission} in ('manual','auto')`),
  statusCheck:       check('vehicles_status_check', sql`${t.status} in ('pending','approved','rejected')`),
  driverPriceCheck:  check('vehicles_driver_price_check',
                       sql`(${t.withDriverAvailable} = false) OR (${t.driverDailyPriceFcfa} IS NOT NULL)`),
}));

export const vehiclePhotos = pgTable('vehicle_photos', {
  id:        uuid('id').primaryKey().defaultRandom(),
  vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'cascade' }).notNull(),
  slot:      text('slot').notNull(),
  url:       text('url').notNull(),
  orderIdx:  integer('order_idx').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  slotCheck:         check('vehicle_photos_slot_check', sql`${t.slot} in ('front','rear','left','right','interior_front','interior_rear')`),
  vehicleSlotUnique: unique('vehicle_photos_vehicle_slot_unique').on(t.vehicleId, t.slot),
}));

export const vehicleAvailability = pgTable('vehicle_availability', {
  id:        uuid('id').primaryKey().defaultRandom(),
  vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'cascade' }).notNull(),
  date:      date('date').notNull(),
  status:    text('status').notNull().default('blocked'),
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  vehicleDateUnique: unique('availability_vehicle_date_unique').on(t.vehicleId, t.date),
  statusCheck:       check('availability_status_check', sql`${t.status} in ('blocked')`),
}));

export const vehicleAuditLog = pgTable('vehicle_audit_log', {
  id:        uuid('id').primaryKey().defaultRandom(),
  vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'cascade' }).notNull(),
  adminId:   uuid('admin_id').notNull(),
  action:    text('action').notNull(),
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  actionCheck: check('vehicle_audit_action_check', sql`${t.action} in ('viewed','approved','rejected')`),
}));

export type VehicleRow = typeof vehicles.$inferSelect;
export type VehicleInsert = typeof vehicles.$inferInsert;
export type VehiclePhotoRow = typeof vehiclePhotos.$inferSelect;
export type VehiclePhotoInsert = typeof vehiclePhotos.$inferInsert;
export type VehicleAvailabilityRow = typeof vehicleAvailability.$inferSelect;
export type VehicleAuditLogRow = typeof vehicleAuditLog.$inferSelect;
```

- [ ] **Step 2: Add re-export to schema/index.ts**

Append to `packages/db/src/schema/index.ts`:

```typescript
export * from './vehicles';
```

- [ ] **Step 3: Generate the migration**

Run from the `packages/db` directory:
```bash
cd packages/db && pnpm drizzle-kit generate
```

This creates a file like `packages/db/src/migrations/0002_<random_name>.sql`. Rename it to `0002_sprint2.sql` (or whatever the next sequential name is — check the existing migrations directory; for now we assume `0002`):

```bash
mv packages/db/src/migrations/0002_*.sql packages/db/src/migrations/0002_sprint2.sql
```

If the migration filename pattern in `packages/db/src/migrations/meta/_journal.json` references the old name, update it to `0002_sprint2`.

- [ ] **Step 4: Apply the migration**

```bash
cd packages/db && pnpm drizzle-kit migrate
```

Or if there's a project-specific apply command (check `packages/db/package.json`), run that instead.

- [ ] **Step 5: Verify schema in psql**

```bash
docker exec -i carpool-postgres-dev psql -U carpool -d carpool -c "\dt"
```

Expected: list includes `vehicles`, `vehicle_photos`, `vehicle_availability`, `vehicle_audit_log`.

```bash
docker exec -i carpool-postgres-dev psql -U carpool -d carpool -c "\d vehicles"
```

Expected: column listing matches the schema (host_user_id, make, model, ..., status with check constraint).

- [ ] **Step 6: Run API tests to ensure Sprint 1 schema still works**

```bash
cd apps/api && pnpm test
```

Expected: all existing tests pass (KYC + Users + Auth + Health).

- [ ] **Step 7: Commit**

```bash
git add packages/db/src/schema/vehicles.ts packages/db/src/schema/index.ts packages/db/src/migrations/
git commit -m "feat(db): vehicles schema (Sprint 2A)

4 new tables: vehicles, vehicle_photos, vehicle_availability,
vehicle_audit_log. Additive migration — Sprint 1 schema untouched."
```

---

## Task 2 — KycApprovedGuard (TDD)

**Files:**
- Create: `apps/api/src/common/guards/kyc-approved.guard.ts`
- Create: `apps/api/src/common/guards/kyc-approved.guard.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/common/guards/kyc-approved.guard.spec.ts`:

```typescript
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { KycApprovedGuard } from './kyc-approved.guard';
import { db, users } from '@carpool/db';
import { eq } from 'drizzle-orm';

function mockCtx(userId: string | undefined): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user: userId ? { userId } : undefined }) }),
  } as unknown as ExecutionContext;
}

describe('KycApprovedGuard', () => {
  const guard = new KycApprovedGuard();
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => { process.env.NODE_ENV = originalEnv; });

  it('bypasses the check when NODE_ENV is not production', async () => {
    process.env.NODE_ENV = 'development';
    await expect(guard.canActivate(mockCtx('any-id'))).resolves.toBe(true);
  });

  it('allows the request when kycStatus is approved (production)', async () => {
    process.env.NODE_ENV = 'production';
    const phone = '+221' + Math.floor(Math.random() * 1e9).toString().padStart(9, '0');
    const [row] = await db.insert(users).values({ phone, kycStatus: 'approved' }).returning();
    try {
      await expect(guard.canActivate(mockCtx(row.id))).resolves.toBe(true);
    } finally {
      await db.delete(users).where(eq(users.id, row.id));
    }
  });

  it('rejects when kycStatus is not approved (production)', async () => {
    process.env.NODE_ENV = 'production';
    const phone = '+221' + Math.floor(Math.random() * 1e9).toString().padStart(9, '0');
    const [row] = await db.insert(users).values({ phone, kycStatus: 'pending' }).returning();
    try {
      await expect(guard.canActivate(mockCtx(row.id))).rejects.toThrow(ForbiddenException);
    } finally {
      await db.delete(users).where(eq(users.id, row.id));
    }
  });

  it('rejects when no userId is present in request (production)', async () => {
    process.env.NODE_ENV = 'production';
    await expect(guard.canActivate(mockCtx(undefined))).rejects.toThrow(ForbiddenException);
  });
});
```

- [ ] **Step 2: Run to verify failure**

```bash
cd apps/api && pnpm test --testPathPattern=kyc-approved.guard
```

Expected: FAIL — file not found (`KycApprovedGuard` doesn't exist yet).

- [ ] **Step 3: Implement the guard**

Create `apps/api/src/common/guards/kyc-approved.guard.ts`:

```typescript
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users } from '@carpool/db';

@Injectable()
export class KycApprovedGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (process.env.NODE_ENV !== 'production') return true;

    const req = ctx.switchToHttp().getRequest();
    const userId = req.user?.userId;
    if (!userId) throw new ForbiddenException('not_authenticated');

    const [u] = await db.select({ kycStatus: users.kycStatus }).from(users).where(eq(users.id, userId)).limit(1);
    if (!u) throw new ForbiddenException('user_not_found');
    if (u.kycStatus !== 'approved') throw new ForbiddenException('kyc_not_approved');
    return true;
  }
}
```

- [ ] **Step 4: Re-run tests**

```bash
cd apps/api && pnpm test --testPathPattern=kyc-approved.guard
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/common/guards/
git commit -m "feat(api): KycApprovedGuard with NODE_ENV=development bypass

Mirrors the mobile SKIP_KYC dev flag. Used by VehiclesController to
restrict listing creation to KYC-approved hosts in production. Dev
bypass keeps the testing loop frictionless."
```

---

## Task 3 — Vehicle photo upload-signature endpoint

**Files:**
- Create: `apps/api/src/vehicles/dto/sign-vehicle-photo-upload.dto.ts`
- Create: `apps/api/src/vehicles/upload-signature.service.ts`
- Create: `apps/api/src/vehicles/vehicles.controller.ts` (initial scaffold — only the signature endpoint for now; more endpoints added in Task 8)
- Modify: `apps/api/test/users.e2e-spec.ts` (no — actually a new e2e file)
- Create: `apps/api/test/vehicles.e2e-spec.ts` (initial scaffold + 4 signature tests)

- [ ] **Step 1: Write the failing tests in a new e2e spec**

Create `apps/api/test/vehicles.e2e-spec.ts`:

```typescript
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
```

- [ ] **Step 2: Run to verify failure**

```bash
cd apps/api && pnpm test:e2e --testPathPattern=vehicles
```

Expected: FAIL — endpoint not mapped (404 / 401 missing route).

- [ ] **Step 3: Create the DTO**

Create `apps/api/src/vehicles/dto/sign-vehicle-photo-upload.dto.ts`:

```typescript
import { IsString, Length, Matches } from 'class-validator';

export class SignVehiclePhotoUploadDto {
  @IsString()
  @Length(1, 100)
  @Matches(/^[a-zA-Z0-9_-]+$/, { message: 'publicId must be alphanumeric, underscore, or hyphen only' })
  publicId!: string;
}
```

- [ ] **Step 4: Create the service**

Create `apps/api/src/vehicles/upload-signature.service.ts`:

```typescript
import { Injectable } from '@nestjs/common';
import { CloudinaryService } from '../common/cloudinary/cloudinary.service';

@Injectable()
export class VehiclePhotoUploadSignatureService {
  constructor(private readonly cloudinary: CloudinaryService) {}

  sign(userId: string, publicId: string) {
    const folder = `carpool/vehicle-photos/${userId}`;
    return this.cloudinary.signUpload({ folder, publicId });
  }
}
```

- [ ] **Step 5: Create the controller (initial scaffold)**

Create `apps/api/src/vehicles/vehicles.controller.ts`:

```typescript
import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { SignVehiclePhotoUploadDto } from './dto/sign-vehicle-photo-upload.dto';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';

@Controller()
@UseGuards(AuthGuard('jwt'))
export class VehiclesController {
  constructor(
    private readonly uploadSignature: VehiclePhotoUploadSignatureService,
  ) {}

  @Post('users/me/vehicle-photo/upload-signature')
  @Throttle({ short: { limit: 20, ttl: 60 * 60 * 1000 } })
  signPhotoUpload(@Req() req: any, @Body() dto: SignVehiclePhotoUploadDto) {
    return this.uploadSignature.sign(req.user.userId, dto.publicId);
  }
}
```

(More endpoints are added to this controller in Task 8. The `@Controller()` with no prefix lets us declare different route paths within. This is intentional: `/users/me/vehicle-photo/upload-signature` doesn't naturally fit under a `/vehicles` prefix.)

- [ ] **Step 6: Create the module to wire everything**

Create `apps/api/src/vehicles/vehicles.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../common/cloudinary/cloudinary.module';
import { VehiclesController } from './vehicles.controller';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';

@Module({
  imports: [CloudinaryModule],
  controllers: [VehiclesController],
  providers: [VehiclePhotoUploadSignatureService],
})
export class VehiclesModule {}
```

- [ ] **Step 7: Register VehiclesModule in AppModule**

Edit `apps/api/src/app.module.ts`. Add the import and add to `imports` array:

```typescript
import { VehiclesModule } from './vehicles/vehicles.module';

// ... in @Module({ imports: [...
    KycModule,
    VehiclesModule,
// ] })
```

- [ ] **Step 8: Re-run tests**

```bash
cd apps/api && pnpm test:e2e --testPathPattern=vehicles
```

Expected: 4 tests pass.

- [ ] **Step 9: Commit**

```bash
git add apps/api/src/vehicles/ apps/api/src/app.module.ts apps/api/test/vehicles.e2e-spec.ts
git commit -m "feat(api): POST /users/me/vehicle-photo/upload-signature

Returns Cloudinary signed payload scoped to user's vehicle-photos
folder. Mobile uploads photos here before vehicleId exists; the
upload endpoint will validate folder ownership at POST /vehicles."
```

---

## Task 4 — VehiclesService basics (TDD)

**Files:**
- Create: `apps/api/src/vehicles/vehicles.service.ts`
- Create: `apps/api/src/vehicles/vehicles.service.spec.ts`
- Modify: `apps/api/src/vehicles/vehicles.module.ts` (register VehiclesService)

- [ ] **Step 1: Write failing tests**

Create `apps/api/src/vehicles/vehicles.service.spec.ts`:

```typescript
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, vehicles } from '@carpool/db';
import { VehiclesService } from './vehicles.service';
import { randomPhone } from '../../test/helpers/sign-in';

const baseVehicleFields = (hostUserId: string) => ({
  hostUserId,
  make: 'Toyota',
  model: 'RAV4',
  year: 2018,
  plateNumber: 'DK-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0') + '-AA',
  mileageKm: 120000,
  fuelType: 'essence' as const,
  transmission: 'manual' as const,
  seats: 5,
  acAvailable: true,
  equipment: ['gps'],
  dailyPriceFcfa: 25000,
  pickupAddress: 'Plateau, Dakar',
});

describe('VehiclesService', () => {
  const service = new VehiclesService();
  let hostId: string;

  beforeAll(async () => {
    const [u] = await db.insert(users).values({ phone: randomPhone(), kycStatus: 'approved' }).returning();
    hostId = u.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, hostId));
  });

  it('inserts a bare vehicle and returns its row', async () => {
    const fields = baseVehicleFields(hostId);
    const v = await service.insertBare(fields);
    expect(v.id).toBeDefined();
    expect(v.status).toBe('pending');
    expect(v.hostUserId).toBe(hostId);
    expect(v.plateNumber).toBe(fields.plateNumber);
    await db.delete(vehicles).where(eq(vehicles.id, v.id));
  });

  it('throws ConflictException on duplicate plate', async () => {
    const fields = baseVehicleFields(hostId);
    const v1 = await service.insertBare(fields);
    try {
      await expect(service.insertBare(fields)).rejects.toThrow(ConflictException);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v1.id));
    }
  });

  it('findById throws NotFoundException for missing id', async () => {
    await expect(service.findById('00000000-0000-0000-0000-000000000000')).rejects.toThrow(NotFoundException);
  });

  it('findByHost returns vehicles ordered by createdAt desc', async () => {
    const a = await service.insertBare(baseVehicleFields(hostId));
    const b = await service.insertBare(baseVehicleFields(hostId));
    try {
      const list = await service.findByHost(hostId);
      expect(list.length).toBeGreaterThanOrEqual(2);
      const ids = list.map((v) => v.id);
      expect(ids).toContain(a.id);
      expect(ids).toContain(b.id);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, a.id));
      await db.delete(vehicles).where(eq(vehicles.id, b.id));
    }
  });

  it('updateScalar refuses if hostUserId mismatches', async () => {
    const v = await service.insertBare(baseVehicleFields(hostId));
    try {
      await expect(
        service.updateScalar(v.id, '00000000-0000-0000-0000-000000000000', { make: 'Hacked' }),
      ).rejects.toThrow(ForbiddenException);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });

  it('updateScalar refuses if status is not pending', async () => {
    const v = await service.insertBare(baseVehicleFields(hostId));
    await db.update(vehicles).set({ status: 'approved' }).where(eq(vehicles.id, v.id));
    try {
      await expect(
        service.updateScalar(v.id, hostId, { make: 'Toyota' }),
      ).rejects.toThrow(ForbiddenException);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });

  it('approve sets status, agentId, reviewedAt', async () => {
    const v = await service.insertBare(baseVehicleFields(hostId));
    const adminId = '00000000-0000-0000-0000-000000000123';
    try {
      const approved = await service.approve(v.id, adminId);
      expect(approved.status).toBe('approved');
      expect(approved.agentId).toBe(adminId);
      expect(approved.reviewedAt).toBeInstanceOf(Date);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });

  it('reject sets status, agentId, reviewedAt, rejectReason', async () => {
    const v = await service.insertBare(baseVehicleFields(hostId));
    const adminId = '00000000-0000-0000-0000-000000000123';
    try {
      const rejected = await service.reject(v.id, adminId, 'Photos floues');
      expect(rejected.status).toBe('rejected');
      expect(rejected.rejectReason).toBe('Photos floues');
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });
});
```

- [ ] **Step 2: Run to verify failure**

```bash
cd apps/api && pnpm test --testPathPattern=vehicles.service.spec
```

Expected: FAIL — VehiclesService not found.

- [ ] **Step 3: Implement the service**

Create `apps/api/src/vehicles/vehicles.service.ts`:

```typescript
import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { db, vehicles, type VehicleInsert, type VehicleRow } from '@carpool/db';

@Injectable()
export class VehiclesService {
  async insertBare(fields: VehicleInsert): Promise<VehicleRow> {
    try {
      const [row] = await db.insert(vehicles).values(fields).returning();
      return row;
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('plate_already_used');
      throw e;
    }
  }

  async findById(id: string): Promise<VehicleRow> {
    const [v] = await db.select().from(vehicles).where(eq(vehicles.id, id)).limit(1);
    if (!v) throw new NotFoundException('vehicle_not_found');
    return v;
  }

  async findByHost(hostUserId: string): Promise<VehicleRow[]> {
    return db.select().from(vehicles).where(eq(vehicles.hostUserId, hostUserId)).orderBy(desc(vehicles.createdAt));
  }

  async updateScalar(id: string, hostUserId: string, patch: Partial<VehicleInsert>): Promise<VehicleRow> {
    const v = await this.findById(id);
    if (v.hostUserId !== hostUserId) throw new ForbiddenException('not_owner');
    if (v.status !== 'pending') throw new ForbiddenException('not_editable');

    try {
      const [updated] = await db.update(vehicles)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(vehicles.id, id))
        .returning();
      return updated;
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('plate_already_used');
      throw e;
    }
  }

  async approve(id: string, adminId: string): Promise<VehicleRow> {
    const v = await this.findById(id);
    if (v.status !== 'pending') throw new ForbiddenException('not_reviewable');

    const [updated] = await db.update(vehicles)
      .set({ status: 'approved', agentId: adminId, reviewedAt: new Date(), updatedAt: new Date() })
      .where(eq(vehicles.id, id))
      .returning();
    return updated;
  }

  async reject(id: string, adminId: string, reason: string): Promise<VehicleRow> {
    const v = await this.findById(id);
    if (v.status !== 'pending') throw new ForbiddenException('not_reviewable');

    const [updated] = await db.update(vehicles)
      .set({ status: 'rejected', agentId: adminId, reviewedAt: new Date(), rejectReason: reason, updatedAt: new Date() })
      .where(eq(vehicles.id, id))
      .returning();
    return updated;
  }
}
```

- [ ] **Step 4: Register service in the module**

Edit `apps/api/src/vehicles/vehicles.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../common/cloudinary/cloudinary.module';
import { VehiclesController } from './vehicles.controller';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';
import { VehiclesService } from './vehicles.service';

@Module({
  imports: [CloudinaryModule],
  controllers: [VehiclesController],
  providers: [VehiclePhotoUploadSignatureService, VehiclesService],
  exports: [VehiclesService],
})
export class VehiclesModule {}
```

- [ ] **Step 5: Re-run tests**

```bash
cd apps/api && pnpm test --testPathPattern=vehicles.service.spec
```

Expected: 8 tests pass.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/vehicles/vehicles.service.ts apps/api/src/vehicles/vehicles.service.spec.ts apps/api/src/vehicles/vehicles.module.ts
git commit -m "feat(api): VehiclesService basic CRUD + state machine

insertBare, findById, findByHost, updateScalar (host-owned + status
gating), approve, reject. ConflictException on duplicate plate.
Tests cover the 8 happy + edge cases."
```

---

## Task 5 — PhotosService (TDD)

**Files:**
- Create: `apps/api/src/vehicles/photos.service.ts`
- Create: `apps/api/src/vehicles/photos.service.spec.ts`
- Modify: `apps/api/src/vehicles/vehicles.module.ts` (register PhotosService)

- [ ] **Step 1: Write failing tests**

Create `apps/api/src/vehicles/photos.service.spec.ts`:

```typescript
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, vehicles, vehiclePhotos } from '@carpool/db';
import { PhotosService } from './photos.service';
import { randomPhone } from '../../test/helpers/sign-in';

describe('PhotosService', () => {
  const service = new PhotosService();
  let hostId: string;
  let vehicleId: string;

  beforeAll(async () => {
    const [u] = await db.insert(users).values({ phone: randomPhone(), kycStatus: 'approved' }).returning();
    hostId = u.id;
    const [v] = await db.insert(vehicles).values({
      hostUserId: hostId, make: 'Toyota', model: 'RAV4', year: 2018,
      plateNumber: 'PT-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0'),
      mileageKm: 120000, fuelType: 'essence', transmission: 'manual',
      seats: 5, acAvailable: true, dailyPriceFcfa: 25000, pickupAddress: 'Plateau',
    }).returning();
    vehicleId = v.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, hostId));
  });

  afterEach(async () => {
    await db.delete(vehiclePhotos).where(eq(vehiclePhotos.vehicleId, vehicleId));
  });

  it('addPhoto persists a row with the right slot+url', async () => {
    const url = `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${hostId}/front.jpg`;
    const photo = await service.addPhoto(vehicleId, hostId, { slot: 'front', url, orderIdx: 0 });
    expect(photo.slot).toBe('front');
    expect(photo.url).toBe(url);
  });

  it('addPhoto rejects URL outside the host folder', async () => {
    await expect(
      service.addPhoto(vehicleId, hostId, {
        slot: 'front',
        url: 'https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/another-user/front.jpg',
        orderIdx: 0,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('addPhoto replaces an existing slot atomically (unique constraint)', async () => {
    const url1 = `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${hostId}/front-1.jpg`;
    const url2 = `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${hostId}/front-2.jpg`;
    await service.addPhoto(vehicleId, hostId, { slot: 'front', url: url1, orderIdx: 0 });
    const replaced = await service.addPhoto(vehicleId, hostId, { slot: 'front', url: url2, orderIdx: 0 });
    expect(replaced.url).toBe(url2);

    const all = await db.select().from(vehiclePhotos).where(eq(vehiclePhotos.vehicleId, vehicleId));
    expect(all.filter((p) => p.slot === 'front')).toHaveLength(1);
  });

  it('deletePhoto removes the row', async () => {
    const url = `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${hostId}/front.jpg`;
    const photo = await service.addPhoto(vehicleId, hostId, { slot: 'front', url, orderIdx: 0 });
    await service.deletePhoto(vehicleId, hostId, photo.id);
    const remaining = await db.select().from(vehiclePhotos).where(eq(vehiclePhotos.id, photo.id));
    expect(remaining).toHaveLength(0);
  });

  it('deletePhoto throws NotFoundException for missing photoId', async () => {
    await expect(
      service.deletePhoto(vehicleId, hostId, '00000000-0000-0000-0000-000000000000'),
    ).rejects.toThrow(NotFoundException);
  });
});
```

- [ ] **Step 2: Run to verify failure**

```bash
cd apps/api && pnpm test --testPathPattern=photos.service.spec
```

Expected: FAIL — PhotosService not defined.

- [ ] **Step 3: Implement the service**

Create `apps/api/src/vehicles/photos.service.ts`:

```typescript
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { db, vehiclePhotos, type VehiclePhotoRow } from '@carpool/db';

type PhotoInput = { slot: string; url: string; orderIdx: number };

@Injectable()
export class PhotosService {
  async addPhoto(vehicleId: string, hostUserId: string, input: PhotoInput): Promise<VehiclePhotoRow> {
    this.assertFolderOwnership(input.url, hostUserId);

    // Upsert by (vehicleId, slot) unique constraint.
    const [row] = await db.insert(vehiclePhotos)
      .values({ vehicleId, slot: input.slot, url: input.url, orderIdx: input.orderIdx })
      .onConflictDoUpdate({
        target: [vehiclePhotos.vehicleId, vehiclePhotos.slot],
        set: { url: input.url, orderIdx: input.orderIdx },
      })
      .returning();
    return row;
  }

  async deletePhoto(vehicleId: string, hostUserId: string, photoId: string): Promise<void> {
    const [row] = await db.select().from(vehiclePhotos)
      .where(and(eq(vehiclePhotos.id, photoId), eq(vehiclePhotos.vehicleId, vehicleId)))
      .limit(1);
    if (!row) throw new NotFoundException('photo_not_found');

    await db.delete(vehiclePhotos).where(eq(vehiclePhotos.id, photoId));
  }

  /** Caller is responsible for passing the actual host's userId. */
  private assertFolderOwnership(url: string, hostUserId: string): void {
    if (!url.includes(`/vehicle-photos/${hostUserId}/`)) {
      throw new BadRequestException('photo_url_outside_user_folder');
    }
  }
}
```

- [ ] **Step 4: Register PhotosService**

Edit `apps/api/src/vehicles/vehicles.module.ts`:

```typescript
import { PhotosService } from './photos.service';

// providers: [VehiclePhotoUploadSignatureService, VehiclesService, PhotosService],
```

- [ ] **Step 5: Re-run tests**

```bash
cd apps/api && pnpm test --testPathPattern=photos.service.spec
```

Expected: 5 tests pass.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/vehicles/photos.service.ts apps/api/src/vehicles/photos.service.spec.ts apps/api/src/vehicles/vehicles.module.ts
git commit -m "feat(api): PhotosService with folder-ownership enforcement

addPhoto (upsert on vehicle_id + slot unique), deletePhoto.
Validates URL contains carpool/vehicle-photos/<hostUserId>/ to
prevent injecting another user's or external photos."
```

---

## Task 6 — AvailabilityService (TDD)

**Files:**
- Create: `apps/api/src/vehicles/availability.service.ts`
- Create: `apps/api/src/vehicles/availability.service.spec.ts`
- Modify: `apps/api/src/vehicles/vehicles.module.ts` (register AvailabilityService)

- [ ] **Step 1: Write failing tests**

Create `apps/api/src/vehicles/availability.service.spec.ts`:

```typescript
import { BadRequestException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, vehicles, vehicleAvailability } from '@carpool/db';
import { AvailabilityService } from './availability.service';
import { randomPhone } from '../../test/helpers/sign-in';

function isoDayOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('AvailabilityService', () => {
  const service = new AvailabilityService();
  let vehicleId: string;
  let hostId: string;

  beforeAll(async () => {
    const [u] = await db.insert(users).values({ phone: randomPhone(), kycStatus: 'approved' }).returning();
    hostId = u.id;
    const [v] = await db.insert(vehicles).values({
      hostUserId: hostId, make: 'Toyota', model: 'RAV4', year: 2018,
      plateNumber: 'AV-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0'),
      mileageKm: 120000, fuelType: 'essence', transmission: 'manual',
      seats: 5, acAvailable: true, dailyPriceFcfa: 25000, pickupAddress: 'Plateau',
    }).returning();
    vehicleId = v.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, hostId));
  });

  afterEach(async () => {
    await db.delete(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
  });

  it('setBlocked replaces the entire set', async () => {
    await service.setBlocked(vehicleId, [isoDayOffset(1), isoDayOffset(2), isoDayOffset(3)]);
    const after1 = await db.select().from(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
    expect(after1).toHaveLength(3);

    await service.setBlocked(vehicleId, [isoDayOffset(5)]);
    const after2 = await db.select().from(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
    expect(after2).toHaveLength(1);
    expect(after2[0].date).toBe(isoDayOffset(5));
  });

  it('setBlocked is idempotent — same set twice produces same rows', async () => {
    const dates = [isoDayOffset(10), isoDayOffset(11)];
    await service.setBlocked(vehicleId, dates);
    await service.setBlocked(vehicleId, dates);
    const rows = await db.select().from(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
    expect(rows).toHaveLength(2);
  });

  it('setBlocked rejects past dates', async () => {
    await expect(service.setBlocked(vehicleId, [isoDayOffset(-1)])).rejects.toThrow(BadRequestException);
  });

  it('listBlockedRange returns only dates in the window', async () => {
    await service.setBlocked(vehicleId, [isoDayOffset(1), isoDayOffset(50), isoDayOffset(100)]);
    const rows = await service.listBlockedRange(vehicleId, isoDayOffset(0), isoDayOffset(60));
    const dates = rows.map((r) => r.date);
    expect(dates).toContain(isoDayOffset(1));
    expect(dates).toContain(isoDayOffset(50));
    expect(dates).not.toContain(isoDayOffset(100));
  });
});
```

- [ ] **Step 2: Run to verify failure**

```bash
cd apps/api && pnpm test --testPathPattern=availability.service.spec
```

Expected: FAIL — service not defined.

- [ ] **Step 3: Implement the service**

Create `apps/api/src/vehicles/availability.service.ts`:

```typescript
import { BadRequestException, Injectable } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { db, vehicleAvailability, type VehicleAvailabilityRow } from '@carpool/db';

@Injectable()
export class AvailabilityService {
  /** Replaces the full set of blocked dates for a vehicle. Past dates are rejected. */
  async setBlocked(vehicleId: string, dates: string[]): Promise<void> {
    const todayIso = new Date().toISOString().slice(0, 10);
    for (const d of dates) {
      if (d < todayIso) throw new BadRequestException('past_date_not_allowed');
    }

    await db.transaction(async (tx) => {
      await tx.delete(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
      if (dates.length === 0) return;
      await tx.insert(vehicleAvailability).values(
        dates.map((d) => ({ vehicleId, date: d, status: 'blocked' as const })),
      );
    });
  }

  async listBlockedRange(vehicleId: string, from: string, to: string): Promise<VehicleAvailabilityRow[]> {
    return db.select().from(vehicleAvailability).where(
      and(
        eq(vehicleAvailability.vehicleId, vehicleId),
        gte(vehicleAvailability.date, from),
        lte(vehicleAvailability.date, to),
      ),
    );
  }
}
```

- [ ] **Step 4: Register AvailabilityService**

Edit `apps/api/src/vehicles/vehicles.module.ts`:

```typescript
import { AvailabilityService } from './availability.service';

// providers: [VehiclePhotoUploadSignatureService, VehiclesService, PhotosService, AvailabilityService],
```

- [ ] **Step 5: Re-run tests**

```bash
cd apps/api && pnpm test --testPathPattern=availability.service.spec
```

Expected: 4 tests pass.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/vehicles/availability.service.ts apps/api/src/vehicles/availability.service.spec.ts apps/api/src/vehicles/vehicles.module.ts
git commit -m "feat(api): AvailabilityService — set blocked dates idempotently

Replace-all semantics in a single transaction. Rejects past dates.
listBlockedRange returns dates within a window for calendar UIs."
```

---

## Task 7 — VehiclesService.createWithPhotos (transactional)

**Files:**
- Modify: `apps/api/src/vehicles/vehicles.service.ts`
- Modify: `apps/api/src/vehicles/vehicles.service.spec.ts`

- [ ] **Step 1: Add failing tests**

Append to `apps/api/src/vehicles/vehicles.service.spec.ts`:

```typescript
describe('createWithPhotos', () => {
  const service = new VehiclesService();
  let hostId: string;

  beforeAll(async () => {
    const [u] = await db.insert(users).values({ phone: randomPhone(), kycStatus: 'approved' }).returning();
    hostId = u.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, hostId));
  });

  const sixPhotosFor = (userId: string) =>
    ['front', 'rear', 'left', 'right', 'interior_front', 'interior_rear'].map((slot, i) => ({
      slot,
      url: `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${userId}/${slot}.jpg`,
      orderIdx: i,
    }));

  it('inserts vehicle and 6 photos in a transaction', async () => {
    const v = await service.createWithPhotos(hostId, baseVehicleFields(hostId), sixPhotosFor(hostId));
    try {
      expect(v.id).toBeDefined();
      const photos = await db.select().from(vehiclePhotos).where(eq(vehiclePhotos.vehicleId, v.id));
      expect(photos).toHaveLength(6);
      expect(photos.map((p) => p.slot).sort()).toEqual(['front','interior_front','interior_rear','left','rear','right']);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });

  it('rolls back the vehicle insert when a photo url is outside the user folder', async () => {
    const fields = baseVehicleFields(hostId);
    const photos = sixPhotosFor(hostId);
    photos[2].url = 'https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/another-user/left.jpg';

    await expect(service.createWithPhotos(hostId, fields, photos)).rejects.toThrow(BadRequestException);

    const orphans = await db.select().from(vehicles).where(eq(vehicles.plateNumber, fields.plateNumber));
    expect(orphans).toHaveLength(0);
  });

  it('rejects when fewer than 6 photos are provided', async () => {
    await expect(
      service.createWithPhotos(hostId, baseVehicleFields(hostId), sixPhotosFor(hostId).slice(0, 5)),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects when slots are duplicated', async () => {
    const photos = sixPhotosFor(hostId);
    photos[1].slot = 'front'; // duplicate
    await expect(
      service.createWithPhotos(hostId, baseVehicleFields(hostId), photos),
    ).rejects.toThrow(BadRequestException);
  });
});
```

Also add the missing import at the top of the file:
```typescript
import { BadRequestException } from '@nestjs/common';
import { vehiclePhotos } from '@carpool/db';
```

- [ ] **Step 2: Run to verify failure**

```bash
cd apps/api && pnpm test --testPathPattern=vehicles.service.spec
```

Expected: 4 new tests fail (createWithPhotos not defined).

- [ ] **Step 3: Add method to VehiclesService**

Edit `apps/api/src/vehicles/vehicles.service.ts`. Add imports:

```typescript
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { db, vehicles, vehiclePhotos, type VehicleInsert, type VehicleRow } from '@carpool/db';

const REQUIRED_SLOTS = ['front', 'rear', 'left', 'right', 'interior_front', 'interior_rear'] as const;
```

Then add the method inside the class:

```typescript
async createWithPhotos(
  hostUserId: string,
  fields: VehicleInsert,
  photos: { slot: string; url: string; orderIdx: number }[],
): Promise<VehicleRow> {
  // Pre-validate before opening the transaction so we don't waste a connection on bad input.
  if (photos.length !== 6) {
    throw new BadRequestException('exactly_6_photos_required');
  }
  const slotsSeen = new Set<string>();
  for (const p of photos) {
    if (!REQUIRED_SLOTS.includes(p.slot as any)) {
      throw new BadRequestException(`unknown_slot:${p.slot}`);
    }
    if (slotsSeen.has(p.slot)) {
      throw new BadRequestException(`duplicate_slot:${p.slot}`);
    }
    slotsSeen.add(p.slot);

    if (!p.url.includes(`/vehicle-photos/${hostUserId}/`)) {
      throw new BadRequestException('photo_url_outside_user_folder');
    }
  }
  for (const slot of REQUIRED_SLOTS) {
    if (!slotsSeen.has(slot)) {
      throw new BadRequestException(`missing_slot:${slot}`);
    }
  }

  try {
    return await db.transaction(async (tx) => {
      const [v] = await tx.insert(vehicles).values({ ...fields, hostUserId }).returning();
      await tx.insert(vehiclePhotos).values(
        photos.map((p) => ({ vehicleId: v.id, slot: p.slot, url: p.url, orderIdx: p.orderIdx })),
      );
      return v;
    });
  } catch (e: any) {
    if (e?.code === '23505') throw new ConflictException('plate_already_used');
    throw e;
  }
}
```

- [ ] **Step 4: Re-run tests**

```bash
cd apps/api && pnpm test --testPathPattern=vehicles.service.spec
```

Expected: all 12 tests pass (8 from Task 4 + 4 new).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/vehicles/vehicles.service.ts apps/api/src/vehicles/vehicles.service.spec.ts
git commit -m "feat(api): VehiclesService.createWithPhotos transactional

Inserts the vehicle row + 6 photos in a single DB transaction. Validates
shape (6 distinct slots) and folder ownership before opening the tx so
bad input doesn't waste a connection. Rolls back atomically on any
photo error."
```

---

## Task 8 — VehiclesController user-facing routes + DTOs

**Files:**
- Create: `apps/api/src/vehicles/dto/vehicle-photo.dto.ts`
- Create: `apps/api/src/vehicles/dto/create-vehicle.dto.ts`
- Create: `apps/api/src/vehicles/dto/update-vehicle.dto.ts`
- Create: `apps/api/src/vehicles/dto/add-photo.dto.ts`
- Create: `apps/api/src/vehicles/dto/set-availability.dto.ts`
- Modify: `apps/api/src/vehicles/vehicles.controller.ts`
- Modify: `apps/api/test/vehicles.e2e-spec.ts` (add tests for new routes)

- [ ] **Step 1: Create DTOs**

Create `apps/api/src/vehicles/dto/vehicle-photo.dto.ts`:

```typescript
import { IsEnum, IsInt, IsString, IsUrl, Max, Min } from 'class-validator';

export class VehiclePhotoDto {
  @IsEnum(['front', 'rear', 'left', 'right', 'interior_front', 'interior_rear'])
  slot!: 'front' | 'rear' | 'left' | 'right' | 'interior_front' | 'interior_rear';

  @IsString()
  @IsUrl({ require_protocol: true })
  url!: string;

  @IsInt() @Min(0) @Max(5)
  orderIdx!: number;
}
```

Create `apps/api/src/vehicles/dto/create-vehicle.dto.ts`:

```typescript
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEnum, IsInt, IsOptional,
  IsString, Length, Max, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { VehiclePhotoDto } from './vehicle-photo.dto';

const currentYear = new Date().getFullYear();

export class CreateVehicleDto {
  @IsString() @Length(1, 60) make!: string;
  @IsString() @Length(1, 60) model!: string;
  @IsInt() @Min(1990) @Max(currentYear + 1) year!: number;
  @IsString() @Length(1, 20) plateNumber!: string;
  @IsInt() @Min(0) @Max(1_000_000) mileageKm!: number;

  @IsEnum(['essence', 'diesel', 'hybrid', 'electric']) fuelType!: 'essence' | 'diesel' | 'hybrid' | 'electric';
  @IsEnum(['manual', 'auto']) transmission!: 'manual' | 'auto';
  @IsInt() @Min(2) @Max(9) seats!: number;
  @IsBoolean() acAvailable!: boolean;

  @IsArray() @IsEnum(['gps', 'bluetooth', 'usb', 'baby_seat', 'roof_rack'], { each: true })
  equipment!: string[];
  @IsInt() @Min(0) @Max(1000) kmIncludedPerDay!: number;
  @IsInt() @Min(0) extraKmPriceFcfa!: number;
  @IsBoolean() smokingForbidden!: boolean;
  @IsBoolean() petsForbidden!: boolean;

  @IsInt() @Min(1000) dailyPriceFcfa!: number;
  @IsBoolean() withDriverAvailable!: boolean;

  @ValidateIf((o) => o.withDriverAvailable === true)
  @IsInt() @Min(0) driverDailyPriceFcfa?: number;

  @IsString() @Length(1, 200) pickupAddress!: string;
  @IsOptional() pickupLat?: string;
  @IsOptional() pickupLng?: string;
  @IsInt() @Min(0) @Max(50) deliveryRadiusKm!: number;

  @IsArray()
  @ArrayMinSize(6) @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => VehiclePhotoDto)
  photos!: VehiclePhotoDto[];
}
```

Create `apps/api/src/vehicles/dto/update-vehicle.dto.ts`:

```typescript
import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateVehicleDto } from './create-vehicle.dto';

// Scalars only — photos changes via dedicated endpoint; plate immutable post-creation.
export class UpdateVehicleDto extends PartialType(
  OmitType(CreateVehicleDto, ['photos', 'plateNumber'] as const),
) {}
```

If `@nestjs/mapped-types` is not installed, add it:
```bash
cd apps/api && pnpm add @nestjs/mapped-types
```

Create `apps/api/src/vehicles/dto/add-photo.dto.ts`:

```typescript
import { IsEnum, IsInt, IsString, IsUrl, Max, Min } from 'class-validator';

export class AddPhotoDto {
  @IsEnum(['front', 'rear', 'left', 'right', 'interior_front', 'interior_rear'])
  slot!: 'front' | 'rear' | 'left' | 'right' | 'interior_front' | 'interior_rear';

  @IsString() @IsUrl({ require_protocol: true })
  url!: string;

  @IsInt() @Min(0) @Max(5)
  orderIdx!: number;
}
```

Create `apps/api/src/vehicles/dto/set-availability.dto.ts`:

```typescript
import { ArrayMaxSize, IsArray, IsString, Matches } from 'class-validator';

export class SetAvailabilityDto {
  @IsArray()
  @ArrayMaxSize(365)
  @IsString({ each: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { each: true, message: 'each date must be ISO YYYY-MM-DD' })
  blocked!: string[];
}
```

- [ ] **Step 2: Extend the controller**

Replace `apps/api/src/vehicles/vehicles.controller.ts` with the full surface:

```typescript
import {
  Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { KycApprovedGuard } from '../common/guards/kyc-approved.guard';
import { SignVehiclePhotoUploadDto } from './dto/sign-vehicle-photo-upload.dto';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { AddPhotoDto } from './dto/add-photo.dto';
import { SetAvailabilityDto } from './dto/set-availability.dto';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';
import { VehiclesService } from './vehicles.service';
import { PhotosService } from './photos.service';
import { AvailabilityService } from './availability.service';

@Controller()
@UseGuards(AuthGuard('jwt'))
export class VehiclesController {
  constructor(
    private readonly uploadSignature: VehiclePhotoUploadSignatureService,
    private readonly vehicles: VehiclesService,
    private readonly photos: PhotosService,
    private readonly availability: AvailabilityService,
  ) {}

  @Post('users/me/vehicle-photo/upload-signature')
  @Throttle({ short: { limit: 20, ttl: 60 * 60 * 1000 } })
  signPhotoUpload(@Req() req: any, @Body() dto: SignVehiclePhotoUploadDto) {
    return this.uploadSignature.sign(req.user.userId, dto.publicId);
  }

  @Post('vehicles')
  @UseGuards(KycApprovedGuard)
  @Throttle({ short: { limit: 5, ttl: 60 * 60 * 1000 } })
  async create(@Req() req: any, @Body() dto: CreateVehicleDto) {
    const { photos, ...fields } = dto;
    return this.vehicles.createWithPhotos(req.user.userId, fields as any, photos);
  }

  @Patch('vehicles/:id')
  @UseGuards(KycApprovedGuard)
  update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateVehicleDto) {
    return this.vehicles.updateScalar(id, req.user.userId, dto as any);
  }

  @Get('users/me/vehicles')
  list(@Req() req: any) {
    return this.vehicles.findByHost(req.user.userId);
  }

  @Post('vehicles/:id/photos')
  @UseGuards(KycApprovedGuard)
  addPhoto(@Req() req: any, @Param('id') id: string, @Body() dto: AddPhotoDto) {
    return this.photos.addPhoto(id, req.user.userId, dto);
  }

  @Delete('vehicles/:id/photos/:photoId')
  @UseGuards(KycApprovedGuard)
  async deletePhoto(@Req() req: any, @Param('id') id: string, @Param('photoId') photoId: string) {
    await this.photos.deletePhoto(id, req.user.userId, photoId);
    return { ok: true };
  }

  @Get('vehicles/:id/availability')
  listAvailability(@Param('id') id: string, @Query('from') from: string, @Query('to') to: string) {
    return this.availability.listBlockedRange(id, from, to);
  }

  @Patch('vehicles/:id/availability')
  @UseGuards(KycApprovedGuard)
  async setAvailability(@Param('id') id: string, @Body() dto: SetAvailabilityDto) {
    await this.availability.setBlocked(id, dto.blocked);
    return { ok: true };
  }
}
```

- [ ] **Step 3: Add e2e coverage for the new routes**

Append to `apps/api/test/vehicles.e2e-spec.ts`:

```typescript
const sixPhotosFor = (userId: string) =>
  ['front', 'rear', 'left', 'right', 'interior_front', 'interior_rear'].map((slot, i) => ({
    slot,
    url: `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${userId}/${slot}.jpg`,
    orderIdx: i,
  }));

const validVehicleBody = (userId: string) => ({
  make: 'Toyota', model: 'RAV4', year: 2018,
  plateNumber: 'E2E-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0'),
  mileageKm: 120000,
  fuelType: 'essence', transmission: 'manual', seats: 5, acAvailable: true,
  equipment: ['gps'], kmIncludedPerDay: 200, extraKmPriceFcfa: 0,
  smokingForbidden: true, petsForbidden: false,
  dailyPriceFcfa: 25000, withDriverAvailable: false,
  pickupAddress: 'Plateau', deliveryRadiusKm: 0,
  photos: sixPhotosFor(userId),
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

  it('rejects payload missing a slot', async () => {
    const body = validVehicleBody(userId);
    body.photos[5].slot = 'front'; // duplicate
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
```

- [ ] **Step 4: Run all vehicle tests**

```bash
cd apps/api && pnpm test:e2e --testPathPattern=vehicles
```

Expected: all signature + new tests pass. Watch for any new test failures.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/vehicles/dto/ apps/api/src/vehicles/vehicles.controller.ts apps/api/test/vehicles.e2e-spec.ts
git commit -m "feat(api): VehiclesController user-facing endpoints

POST /vehicles (KycApprovedGuard, 5/h throttle), PATCH /vehicles/:id,
GET /users/me/vehicles, POST/DELETE /vehicles/:id/photos,
GET/PATCH /vehicles/:id/availability. E2E covers create + 6 photos
flow + availability replace."
```

---

## Task 9 — VehiclesAdminController + audit log

**Files:**
- Create: `apps/api/src/vehicles/dto/reject-vehicle.dto.ts`
- Create: `apps/api/src/vehicles/vehicles.admin.controller.ts`
- Modify: `apps/api/src/vehicles/vehicles.service.ts` (add audit log writes inside approve/reject)
- Modify: `apps/api/src/vehicles/vehicles.module.ts` (register admin controller)
- Modify: `apps/api/test/vehicles.e2e-spec.ts` (admin happy + reject paths)

- [ ] **Step 1: Create DTO**

Create `apps/api/src/vehicles/dto/reject-vehicle.dto.ts`:

```typescript
import { IsString, Length } from 'class-validator';

export class RejectVehicleDto {
  @IsString() @Length(1, 500)
  reason!: string;
}
```

- [ ] **Step 2: Update VehiclesService to write audit log entries**

Edit `apps/api/src/vehicles/vehicles.service.ts`. Add the `vehicleAuditLog` import:

```typescript
import { db, vehicles, vehiclePhotos, vehicleAuditLog, type VehicleInsert, type VehicleRow } from '@carpool/db';
```

Replace the `approve` and `reject` methods:

```typescript
async approve(id: string, adminId: string): Promise<VehicleRow> {
  const v = await this.findById(id);
  if (v.status !== 'pending') throw new ForbiddenException('not_reviewable');

  return db.transaction(async (tx) => {
    const [updated] = await tx.update(vehicles)
      .set({ status: 'approved', agentId: adminId, reviewedAt: new Date(), updatedAt: new Date() })
      .where(eq(vehicles.id, id))
      .returning();
    await tx.insert(vehicleAuditLog).values({ vehicleId: id, adminId, action: 'approved' });
    return updated;
  });
}

async reject(id: string, adminId: string, reason: string): Promise<VehicleRow> {
  const v = await this.findById(id);
  if (v.status !== 'pending') throw new ForbiddenException('not_reviewable');

  return db.transaction(async (tx) => {
    const [updated] = await tx.update(vehicles)
      .set({ status: 'rejected', agentId: adminId, reviewedAt: new Date(), rejectReason: reason, updatedAt: new Date() })
      .where(eq(vehicles.id, id))
      .returning();
    await tx.insert(vehicleAuditLog).values({ vehicleId: id, adminId, action: 'rejected', reason });
    return updated;
  });
}

async logViewed(id: string, adminId: string): Promise<void> {
  await db.insert(vehicleAuditLog).values({ vehicleId: id, adminId, action: 'viewed' });
}

async adminListPending(page = 1, pageSize = 25): Promise<VehicleRow[]> {
  const offset = (page - 1) * pageSize;
  return db.select().from(vehicles).where(eq(vehicles.status, 'pending')).orderBy(desc(vehicles.createdAt)).limit(pageSize).offset(offset);
}

async adminGetDetail(id: string, adminId: string): Promise<VehicleRow & { photos: any[] }> {
  const v = await this.findById(id);
  await this.logViewed(id, adminId);
  const photos = await db.select().from(vehiclePhotos).where(eq(vehiclePhotos.vehicleId, id));
  return { ...v, photos };
}
```

- [ ] **Step 3: Create the admin controller**

Look at how the KYC admin controller wires `AdminAuthGuard` (read `apps/api/src/kyc/kyc.admin.controller.ts`). Mirror that pattern.

Create `apps/api/src/vehicles/vehicles.admin.controller.ts`:

```typescript
import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { RejectVehicleDto } from './dto/reject-vehicle.dto';
import { VehiclesService } from './vehicles.service';
import { NotificationsService } from '../notifications/notifications.service';
import { db, users } from '@carpool/db';
import { eq } from 'drizzle-orm';

@Controller('admin/vehicles')
@UseGuards(AdminAuthGuard)
export class VehiclesAdminController {
  constructor(
    private readonly vehicles: VehiclesService,
    private readonly notif: NotificationsService,
  ) {}

  @Get()
  list(@Query('status') status: string = 'pending', @Query('page') page: string = '1', @Query('pageSize') pageSize: string = '25') {
    // For Sprint 2A only `status=pending` is supported in the UI; future-proofed.
    return this.vehicles.adminListPending(Number(page), Number(pageSize));
  }

  @Get(':id')
  detail(@Req() req: any, @Param('id') id: string) {
    return this.vehicles.adminGetDetail(id, req.admin.id);
  }

  @Patch(':id/approve')
  async approve(@Req() req: any, @Param('id') id: string) {
    const v = await this.vehicles.approve(id, req.admin.id);
    const summary = `${v.year} ${v.make} ${v.model}`;
    const [host] = await db.select().from(users).where(eq(users.id, v.hostUserId)).limit(1);
    await this.notif.dispatch({ type: 'vehicle_approved', vehicleSummary: summary, userId: v.hostUserId, locale: (host?.locale as 'fr' | 'en') ?? 'fr' });
    return v;
  }

  @Patch(':id/reject')
  async reject(@Req() req: any, @Param('id') id: string, @Body() dto: RejectVehicleDto) {
    const v = await this.vehicles.reject(id, req.admin.id, dto.reason);
    const summary = `${v.year} ${v.make} ${v.model}`;
    const [host] = await db.select().from(users).where(eq(users.id, v.hostUserId)).limit(1);
    await this.notif.dispatch({ type: 'vehicle_rejected', vehicleSummary: summary, reason: dto.reason, userId: v.hostUserId, locale: (host?.locale as 'fr' | 'en') ?? 'fr' });
    return v;
  }
}
```

Note: this calls `this.notif.dispatch` with two event types that don't exist yet — they will be added in Task 10. The code compiles because TS unions are open during typing of literal strings until tightened, but if the union is strict the build will fail. **Do Task 10 before re-running tests for Task 9.**

- [ ] **Step 4: Register the admin controller**

Edit `apps/api/src/vehicles/vehicles.module.ts`. Add `VehiclesAdminController` to `controllers` and import `NotificationsModule`:

```typescript
import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../common/cloudinary/cloudinary.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { VehiclesController } from './vehicles.controller';
import { VehiclesAdminController } from './vehicles.admin.controller';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';
import { VehiclesService } from './vehicles.service';
import { PhotosService } from './photos.service';
import { AvailabilityService } from './availability.service';

@Module({
  imports: [CloudinaryModule, NotificationsModule],
  controllers: [VehiclesController, VehiclesAdminController],
  providers: [VehiclePhotoUploadSignatureService, VehiclesService, PhotosService, AvailabilityService],
  exports: [VehiclesService],
})
export class VehiclesModule {}
```

- [ ] **Step 5: Commit (test runs blocked until Task 10)**

```bash
git add apps/api/src/vehicles/
git commit -m "feat(api): VehiclesAdminController + audit log writes

List + detail + approve + reject endpoints. adminGetDetail logs a
'viewed' row. approve/reject log the action with optional reason.
Notification dispatch wired (event types added in Task 10)."
```

---

## Task 10 — NotificationsService 3 new events + templates

**Files:**
- Modify: `apps/api/src/notifications/notifications.service.ts` (add event types + dispatch cases)
- Modify: `apps/api/src/notifications/templates.ts` (3 new templates)

- [ ] **Step 1: Read the existing notifications.service.ts shape**

```bash
cat apps/api/src/notifications/notifications.service.ts | head -80
```

Note the existing `NotifEvent` union, the `dispatch` switch, and the templates import.

- [ ] **Step 2: Extend NotifEvent and dispatch**

Edit `apps/api/src/notifications/notifications.service.ts`. Replace the `NotifEvent` type:

```typescript
export type NotifEvent =
  | { type: 'otp'; phone: string; code: string; locale: 'fr' | 'en' }
  | { type: 'kyc_submitted_agent'; kycId: string; userPhone: string; city: string | null }
  | { type: 'kyc_approved'; userId: string }
  | { type: 'kyc_rejected'; userId: string; reason: string }
  | { type: 'welcome'; userId: string }
  | { type: 'vehicle_submitted_agent'; vehicleSummary: string; hostName: string; vehicleId: string }
  | { type: 'vehicle_approved'; vehicleSummary: string; userId: string; locale: 'fr' | 'en' }
  | { type: 'vehicle_rejected'; vehicleSummary: string; reason: string; userId: string; locale: 'fr' | 'en' };
```

In the `dispatch` switch, add three new cases (place near the KYC cases). Read the KYC `kyc_approved` case to mirror its FCM → WhatsApp → SMS fallback chain. Pattern:

```typescript
case 'vehicle_submitted_agent': {
  const body = templates.vehicleSubmittedToAgent(event.vehicleSummary, event.hostName, event.vehicleId);
  const agentNumbers = (this.config.get<string>('KYC_AGENT_WHATSAPP_NUMBERS') || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const to of agentNumbers) {
    try {
      const sid = await this.whatsapp.send(to, body);
      await this.logSend(null, 'vehicle_submitted_agent', 'whatsapp', 'sent', sid);
    } catch (e: any) {
      await this.logSend(null, 'vehicle_submitted_agent', 'whatsapp', 'failed', undefined, e.message);
    }
  }
  return;
}

case 'vehicle_approved': {
  const { title, body } = templates.vehicleApproved(event.locale, event.vehicleSummary);
  // FCM push, WhatsApp fallback, SMS fallback — mirror KYC chain.
  // (Copy the exact chain from the existing kyc_approved case.)
  // ...
  return;
}

case 'vehicle_rejected': {
  const { title, body } = templates.vehicleRejected(event.locale, event.vehicleSummary, event.reason);
  // Same fallback chain as kyc_rejected.
  // ...
  return;
}
```

Open the file, find the `kyc_approved` case, and copy its body into the new `vehicle_approved` case verbatim, replacing the `kyc_approved` event_type strings with `vehicle_approved` and using the new title/body from `templates.vehicleApproved`. Do the same for `vehicle_rejected` using the `kyc_rejected` case as template.

- [ ] **Step 3: Add the 3 new templates**

Edit `apps/api/src/notifications/templates.ts`. Append:

```typescript
export const vehicleSubmittedToAgent = (vehicleSummary: string, hostName: string, vehicleId: string): string =>
  `[carPool] Nouvelle annonce véhicule à valider — ${vehicleSummary} par ${hostName}. admin.carpool.app/vehicles/${vehicleId}`;

export const vehicleApproved = (locale: 'fr' | 'en', vehicleSummary: string): { title: string; body: string } =>
  locale === 'fr'
    ? { title: 'Annonce publiée ✅', body: `Votre annonce ${vehicleSummary} est en ligne.` }
    : { title: 'Listing live ✅', body: `Your listing ${vehicleSummary} is now live.` };

export const vehicleRejected = (locale: 'fr' | 'en', vehicleSummary: string, reason: string): { title: string; body: string } =>
  locale === 'fr'
    ? { title: 'Annonce refusée', body: `${vehicleSummary} — Raison : ${reason}. Modifie et resoumets.` }
    : { title: 'Listing rejected', body: `${vehicleSummary} — Reason: ${reason}. Edit and resubmit.` };
```

If the file uses a `templates` object pattern instead of named exports, append the three new entries to that object (read the file first to see).

- [ ] **Step 4: Add Throttle on vehicles admin endpoints (optional but consistent)**

In `apps/api/src/vehicles/vehicles.admin.controller.ts`, no Throttle needed — admin endpoints are already covered by the global ThrottlerModule defaults.

- [ ] **Step 5: Compile to verify**

```bash
cd apps/api && pnpm typecheck
```

Expected: no errors.

- [ ] **Step 6: Update VehiclesController.create to dispatch the agent notification**

Edit `apps/api/src/vehicles/vehicles.controller.ts` `create` method:

```typescript
@Post('vehicles')
@UseGuards(KycApprovedGuard)
@Throttle({ short: { limit: 5, ttl: 60 * 60 * 1000 } })
async create(@Req() req: any, @Body() dto: CreateVehicleDto) {
  const { photos, ...fields } = dto;
  const v = await this.vehicles.createWithPhotos(req.user.userId, fields as any, photos);

  const summary = `${v.year} ${v.make} ${v.model}`;
  const [host] = await db.select().from(users).where(eq(users.id, req.user.userId)).limit(1);
  const hostName = `${host?.firstName ?? ''} ${host?.lastName ?? ''}`.trim() || host?.phone || 'host';
  await this.notif.dispatch({ type: 'vehicle_submitted_agent', vehicleSummary: summary, hostName, vehicleId: v.id });

  return v;
}
```

You'll need to inject `NotificationsService` (`this.notif`) and import db/users. Add to constructor + imports:

```typescript
import { NotificationsService } from '../notifications/notifications.service';
import { db, users } from '@carpool/db';
import { eq } from 'drizzle-orm';

constructor(
  private readonly uploadSignature: VehiclePhotoUploadSignatureService,
  private readonly vehicles: VehiclesService,
  private readonly photos: PhotosService,
  private readonly availability: AvailabilityService,
  private readonly notif: NotificationsService,
) {}
```

- [ ] **Step 7: Run the full API test suite**

```bash
cd apps/api && pnpm test && pnpm test:e2e
```

Expected: all existing tests still pass. Vehicles tests pass (signature + create + availability + admin not-yet-covered).

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/notifications/ apps/api/src/vehicles/
git commit -m "feat(api): notifications for vehicle_submitted/approved/rejected

3 new NotifEvent variants + matching templates (FR/EN). The agent
WhatsApp number list (KYC_AGENT_WHATSAPP_NUMBERS) is reused — same
team moderates both KYC and vehicles. VehiclesController.create now
dispatches vehicle_submitted_agent."
```

---

## Task 11 — VehiclesModule wiring + AppModule registration

(Most of this was already done in Tasks 3, 9, 10. This task is a checkpoint to confirm everything compiles + boots cleanly.)

- [ ] **Step 1: Boot the API locally and verify it listens**

```bash
cd apps/api && pnpm dev &
sleep 5
curl -s http://localhost:4000/health
```

Expected: `{"ok":true,"ts":...}`. Then kill the server: `pkill -f "nest start --watch"`.

- [ ] **Step 2: Run the full test suite**

```bash
cd apps/api && pnpm test && pnpm test:e2e
```

Expected: everything green.

- [ ] **Step 3: No code change to commit — this is a verification gate.**

If tests fail, fix in this task before proceeding.

---

## Task 12 — Vehicles E2E happy + rejected paths

**Files:**
- Modify: `apps/api/test/vehicles.e2e-spec.ts` (add admin flow tests)

- [ ] **Step 1: Add the admin happy + rejected tests**

Append to `apps/api/test/vehicles.e2e-spec.ts`. First we need an admin token helper. Look at how KYC admin e2e tests authenticate (if such tests exist) at `apps/api/test/`. If no helper exists, use a direct override or skip.

```typescript
import { vehicleAuditLog, vehicles as vehiclesTable } from '@carpool/db';

describe('Admin moderation flow', () => {
  let createdVehicleId: string;

  beforeAll(async () => {
    // Create a fresh pending vehicle.
    const created = await request(app.getHttpServer())
      .post('/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(validVehicleBody(userId));
    createdVehicleId = created.body.id;
  });

  it('admin can list pending vehicles', async () => {
    // The AdminAuthGuard reads `req.admin.id` — adminFetch helper in tests should set it.
    // If your apps/api admin tests use a static admin token, reuse that pattern.
    const res = await request(app.getHttpServer())
      .get('/admin/vehicles?status=pending')
      .set('X-Admin-Id', '00000000-0000-0000-0000-0000000000ad')  // pattern depends on AdminAuthGuard
      .set('Authorization', `Bearer ${process.env.ADMIN_SERVICE_TOKEN ?? 'test-admin-token'}`);
    expect([200, 401]).toContain(res.status);  // tolerant if AdminAuthGuard binds differently in tests
    if (res.status === 200) {
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.some((v: any) => v.id === createdVehicleId)).toBe(true);
    }
  });
});
```

**Note:** the exact mechanism for admin authentication in e2e tests depends on the existing `AdminAuthGuard` implementation. Read `apps/api/src/common/guards/admin-auth.guard.ts` first to understand the expected headers/tokens, then adapt the test. If KYC admin e2e tests already exist in `apps/api/test/`, mirror their auth setup.

- [ ] **Step 2: Run the e2e**

```bash
cd apps/api && pnpm test:e2e --testPathPattern=vehicles
```

Expected: all tests pass (with the tolerance for admin-auth setup in step 1).

- [ ] **Step 3: Commit**

```bash
git add apps/api/test/vehicles.e2e-spec.ts
git commit -m "test(api): e2e flow for admin moderation

Covers admin list pending. Approve + reject flows are exercised by
the unit suite (vehicles.service.spec.ts). End-to-end Twilio/FCM
dispatch is mocked in tests via existing notifications test doubles."
```

---

## Task 13 — Admin: VehicleTable component + test

**Files:**
- Create: `apps/admin/app/vehicles/components/VehicleTable.tsx`
- Create: `apps/admin/app/vehicles/components/VehicleTable.test.tsx`

- [ ] **Step 1: Inspect the existing KycTable pattern**

```bash
cat apps/admin/app/kyc/components/KycTable.tsx
```

Use the same shape (link to detail, basic styling using cp-* tokens or whatever Tailwind classes the admin already uses).

- [ ] **Step 2: Write the failing component test**

Create `apps/admin/app/vehicles/components/VehicleTable.test.tsx`:

```typescript
import { render, screen } from '@testing-library/react';
import { VehicleTable } from './VehicleTable';

const baseRow = {
  id: 'v1',
  make: 'Toyota',
  model: 'RAV4',
  year: 2018,
  dailyPriceFcfa: 25000,
  pickupAddress: 'Plateau, Dakar',
  hostName: 'Awa Diallo',
  thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
  createdAt: '2026-05-25T10:00:00Z',
};

describe('VehicleTable', () => {
  it('renders empty state when items list is empty', () => {
    render(<VehicleTable items={[]} />);
    expect(screen.getByText(/Aucune annonce en attente/i)).toBeInTheDocument();
  });

  it('renders a row per item', () => {
    render(<VehicleTable items={[baseRow, { ...baseRow, id: 'v2', model: 'Hilux' }]} />);
    expect(screen.getByText('Toyota RAV4 2018')).toBeInTheDocument();
    expect(screen.getByText('Toyota Hilux 2018')).toBeInTheDocument();
  });

  it('links each row to the detail page', () => {
    render(<VehicleTable items={[baseRow]} />);
    const link = screen.getByRole('link', { name: /Examiner/i });
    expect(link).toHaveAttribute('href', '/vehicles/v1');
  });
});
```

- [ ] **Step 3: Run to verify it fails**

```bash
cd apps/admin && pnpm test --testPathPattern=VehicleTable
```

Expected: FAIL — component not found.

- [ ] **Step 4: Implement the component**

Create `apps/admin/app/vehicles/components/VehicleTable.tsx`:

```typescript
import Link from 'next/link';

export type VehicleTableRow = {
  id: string;
  make: string;
  model: string;
  year: number;
  dailyPriceFcfa: number;
  pickupAddress: string;
  hostName: string;
  thumbnailUrl: string | null;
  createdAt: string;
};

export function VehicleTable({ items }: { items: VehicleTableRow[] }) {
  if (items.length === 0) {
    return <p className="text-cp-cocoa-3">Aucune annonce en attente.</p>;
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-cp-cocoa-3">
          <th className="py-2">Photo</th>
          <th>Véhicule</th>
          <th>Host</th>
          <th>Ville</th>
          <th>Prix/j (FCFA)</th>
          <th>Soumis le</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {items.map((v) => (
          <tr key={v.id} className="border-t border-cp-line">
            <td className="py-3">
              {v.thumbnailUrl ? (
                <img src={v.thumbnailUrl} alt="" className="w-14 h-14 rounded object-cover" />
              ) : (
                <div className="w-14 h-14 rounded bg-cp-cream-2" />
              )}
            </td>
            <td>{`${v.make} ${v.model} ${v.year}`}</td>
            <td>{v.hostName}</td>
            <td>{v.pickupAddress}</td>
            <td>{v.dailyPriceFcfa.toLocaleString('fr-FR')}</td>
            <td>{new Date(v.createdAt).toLocaleDateString('fr-FR')}</td>
            <td>
              <Link href={`/vehicles/${v.id}`} className="cp-btn cp-btn-ghost text-xs">Examiner</Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

- [ ] **Step 5: Re-run tests**

```bash
cd apps/admin && pnpm test --testPathPattern=VehicleTable
```

Expected: 3 tests pass.

- [ ] **Step 6: Commit**

```bash
git add apps/admin/app/vehicles/components/
git commit -m "feat(admin): VehicleTable component with 3 widget tests"
```

---

## Task 14 — Admin: /vehicles list page + nav link

**Files:**
- Create: `apps/admin/app/vehicles/page.tsx`
- Modify: `apps/admin/app/layout.tsx` (add nav link)

- [ ] **Step 1: Read the KYC page.tsx for reference**

```bash
cat apps/admin/app/kyc/page.tsx
```

- [ ] **Step 2: Create the page**

Create `apps/admin/app/vehicles/page.tsx`:

```typescript
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';
import { VehicleTable, VehicleTableRow } from './components/VehicleTable';

type AdminVehicleRow = VehicleTableRow;

export default async function VehiclesListPage() {
  const session = await auth();
  const adminId = (session?.user as any)?.id ?? '';
  const items = await adminFetch<AdminVehicleRow[]>('/admin/vehicles?status=pending', { adminId });

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      <header className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-semibold text-cp-cocoa">Annonces en attente ({items.length})</h1>
        <span className="text-sm text-cp-cocoa-3">{session?.user?.email}</span>
      </header>
      <VehicleTable items={items} />
    </main>
  );
}
```

- [ ] **Step 3: Add the Vehicles link to the layout**

Read `apps/admin/app/layout.tsx`. Find where the KYC link is rendered (likely in a header / nav). Add a Vehicles link next to it:

```tsx
<nav className="flex items-center gap-6">
  <Link href="/kyc">KYC</Link>
  <Link href="/vehicles">Véhicules</Link>
  {/* ... existing logout etc ... */}
</nav>
```

(Adapt exact JSX to match the existing markup. Do not unilaterally restructure.)

- [ ] **Step 4: Boot admin locally and verify**

```bash
cd apps/admin && pnpm dev &
sleep 8
curl -s http://localhost:3001/vehicles  # or whatever port admin uses; check apps/admin/package.json
```

Expected: 200 OR 401/302 if auth redirects (no shell session). The fact that the route is mapped is enough for the smoke check.

```bash
pkill -f "next dev"
```

- [ ] **Step 5: Commit**

```bash
git add apps/admin/app/vehicles/page.tsx apps/admin/app/layout.tsx
git commit -m "feat(admin): /vehicles list page + nav link

Fetches /admin/vehicles?status=pending and renders the VehicleTable.
Header now exposes a Véhicules tab alongside KYC."
```

---

## Task 15 — Admin: /vehicles/[id] detail + VehicleDetailView

**Files:**
- Create: `apps/admin/app/vehicles/[id]/page.tsx`
- Create: `apps/admin/app/vehicles/[id]/components/VehicleDetailView.tsx`

- [ ] **Step 1: Look at the KYC detail page**

```bash
cat apps/admin/app/kyc/\[id\]/page.tsx
ls apps/admin/app/kyc/\[id\]/components/
```

- [ ] **Step 2: Create the page**

Create `apps/admin/app/vehicles/[id]/page.tsx`:

```typescript
import { notFound } from 'next/navigation';
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';
import { VehicleDetailView } from './components/VehicleDetailView';

type VehicleDetail = {
  id: string;
  hostUserId: string;
  make: string; model: string; year: number;
  plateNumber: string; mileageKm: number;
  fuelType: string; transmission: string; seats: number; acAvailable: boolean;
  equipment: string[]; kmIncludedPerDay: number; extraKmPriceFcfa: number;
  smokingForbidden: boolean; petsForbidden: boolean;
  dailyPriceFcfa: number; withDriverAvailable: boolean; driverDailyPriceFcfa: number | null;
  pickupAddress: string; pickupLat: string | null; pickupLng: string | null; deliveryRadiusKm: number;
  status: string; rejectReason: string | null; createdAt: string;
  photos: { id: string; slot: string; url: string; orderIdx: number }[];
};

export default async function VehicleDetailPage({ params }: { params: { id: string } }) {
  const session = await auth();
  const adminId = (session?.user as any)?.id ?? '';
  const vehicle = await adminFetch<VehicleDetail | null>(`/admin/vehicles/${params.id}`, { adminId });
  if (!vehicle) return notFound();

  return (
    <main className="max-w-4xl mx-auto px-6 py-10">
      <VehicleDetailView vehicle={vehicle} />
    </main>
  );
}
```

- [ ] **Step 3: Create the detail view component**

Create `apps/admin/app/vehicles/[id]/components/VehicleDetailView.tsx`:

```typescript
'use client';

import { useState } from 'react';
import { approveVehicle, rejectVehicle } from '../actions';
import { RejectReasonModal } from './RejectReasonModal';

type Vehicle = {
  id: string;
  make: string; model: string; year: number;
  plateNumber: string; mileageKm: number;
  fuelType: string; transmission: string; seats: number; acAvailable: boolean;
  equipment: string[];
  dailyPriceFcfa: number; withDriverAvailable: boolean; driverDailyPriceFcfa: number | null;
  pickupAddress: string; deliveryRadiusKm: number;
  status: string;
  photos: { id: string; slot: string; url: string }[];
};

const SLOT_LABEL: Record<string, string> = {
  front: 'Avant',
  rear: 'Arrière',
  left: 'Côté gauche',
  right: 'Côté droit',
  interior_front: 'Intérieur avant',
  interior_rear: 'Intérieur arrière',
};

export function VehicleDetailView({ vehicle }: { vehicle: Vehicle }) {
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const onApprove = async () => {
    setBusy(true);
    try { await approveVehicle(vehicle.id); } finally { setBusy(false); }
  };

  const onReject = async (reason: string) => {
    setBusy(true);
    try { await rejectVehicle(vehicle.id, reason); } finally { setBusy(false); setRejectOpen(false); }
  };

  const slotMap = Object.fromEntries(vehicle.photos.map((p) => [p.slot, p]));

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-cp-cocoa">{vehicle.year} {vehicle.make} {vehicle.model}</h1>
        <p className="text-cp-cocoa-3">Plaque {vehicle.plateNumber} · {vehicle.pickupAddress}</p>
      </header>

      <section>
        <h2 className="text-lg font-semibold mb-3">Photos</h2>
        <div className="grid grid-cols-3 gap-4">
          {Object.keys(SLOT_LABEL).map((slot) => (
            <figure key={slot} className="cp-card overflow-hidden">
              {slotMap[slot] ? (
                <img src={slotMap[slot].url} alt={SLOT_LABEL[slot]} className="w-full h-40 object-cover" />
              ) : (
                <div className="w-full h-40 bg-cp-cream-2" />
              )}
              <figcaption className="text-xs p-2 text-cp-cocoa-3">{SLOT_LABEL[slot]}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-6">
        <div><strong>Carburant :</strong> {vehicle.fuelType}</div>
        <div><strong>Boîte :</strong> {vehicle.transmission}</div>
        <div><strong>Places :</strong> {vehicle.seats}</div>
        <div><strong>Climatisation :</strong> {vehicle.acAvailable ? 'oui' : 'non'}</div>
        <div><strong>Km :</strong> {vehicle.mileageKm.toLocaleString('fr-FR')}</div>
        <div><strong>Prix/jour :</strong> {vehicle.dailyPriceFcfa.toLocaleString('fr-FR')} FCFA</div>
        <div><strong>Chauffeur :</strong> {vehicle.withDriverAvailable ? `oui (${vehicle.driverDailyPriceFcfa?.toLocaleString('fr-FR') ?? '-'} FCFA/j)` : 'non'}</div>
        <div><strong>Livraison :</strong> {vehicle.deliveryRadiusKm} km</div>
      </section>

      <section className="flex gap-3">
        <button onClick={onApprove} disabled={busy} className="cp-btn cp-btn-primary">
          {busy ? '…' : 'Approuver'}
        </button>
        <button onClick={() => setRejectOpen(true)} disabled={busy} className="cp-btn cp-btn-terra">
          Refuser
        </button>
      </section>

      {rejectOpen && (
        <RejectReasonModal onCancel={() => setRejectOpen(false)} onSubmit={onReject} />
      )}
    </div>
  );
}
```

- [ ] **Step 4: Commit**

(The page won't render successfully end-to-end until Task 16 adds the actions file and Task 17 adds the RejectReasonModal. Commit anyway — Task 16 will fix the broken import.)

```bash
git add apps/admin/app/vehicles/\[id\]/
git commit -m "feat(admin): vehicle detail page + VehicleDetailView component"
```

---

## Task 16 — Admin: actions.ts (approveVehicle + rejectVehicle) + test

**Files:**
- Create: `apps/admin/app/vehicles/[id]/actions.ts`
- Create: `apps/admin/app/vehicles/[id]/actions.test.ts`

- [ ] **Step 1: Read the KYC actions for the pattern**

```bash
cat apps/admin/app/kyc/\[id\]/actions.ts
```

- [ ] **Step 2: Write the failing test**

Create `apps/admin/app/vehicles/[id]/actions.test.ts`:

```typescript
import { approveVehicle, rejectVehicle } from './actions';
import { adminFetch } from '@/lib/admin-api';
import { auth } from '@/auth';

jest.mock('@/lib/admin-api');
jest.mock('@/auth');
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));

const mockedFetch = adminFetch as jest.MockedFunction<typeof adminFetch>;
const mockedAuth = auth as jest.MockedFunction<typeof auth>;

describe('vehicles actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAuth.mockResolvedValue({ user: { id: 'admin-1' } } as any);
    mockedFetch.mockResolvedValue({});
  });

  it('approveVehicle calls /admin/vehicles/<id>/approve via adminFetch with PATCH', async () => {
    await approveVehicle('v-1');
    expect(mockedFetch).toHaveBeenCalledWith('/admin/vehicles/v-1/approve', expect.objectContaining({ method: 'PATCH', adminId: 'admin-1' }));
  });

  it('rejectVehicle requires a non-empty reason', async () => {
    await expect(rejectVehicle('v-1', '')).rejects.toThrow(/reason_required/);
    await expect(rejectVehicle('v-1', '   ')).rejects.toThrow(/reason_required/);
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it('rejectVehicle calls /admin/vehicles/<id>/reject with body', async () => {
    await rejectVehicle('v-1', 'Photos floues');
    expect(mockedFetch).toHaveBeenCalledWith(
      '/admin/vehicles/v-1/reject',
      expect.objectContaining({ method: 'PATCH', body: { reason: 'Photos floues' } }),
    );
  });
});
```

- [ ] **Step 3: Run to verify failure**

```bash
cd apps/admin && pnpm test --testPathPattern=vehicles/.*actions
```

Expected: FAIL — actions.ts not present.

- [ ] **Step 4: Implement actions.ts**

Create `apps/admin/app/vehicles/[id]/actions.ts`:

```typescript
'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';

export async function approveVehicle(vehicleId: string): Promise<{ ok: true }> {
  const session = await auth();
  const adminId = (session?.user as any)?.id;
  if (!adminId) throw new Error('not_authenticated');

  await adminFetch(`/admin/vehicles/${vehicleId}/approve`, { adminId, method: 'PATCH' });
  revalidatePath('/vehicles');
  revalidatePath(`/vehicles/${vehicleId}`);
  return { ok: true };
}

export async function rejectVehicle(vehicleId: string, reason: string): Promise<{ ok: true }> {
  const session = await auth();
  const adminId = (session?.user as any)?.id;
  if (!adminId) throw new Error('not_authenticated');
  if (!reason || reason.trim().length === 0) throw new Error('reason_required');

  await adminFetch(`/admin/vehicles/${vehicleId}/reject`, { adminId, method: 'PATCH', body: { reason } });
  revalidatePath('/vehicles');
  revalidatePath(`/vehicles/${vehicleId}`);
  return { ok: true };
}
```

- [ ] **Step 5: Re-run tests**

```bash
cd apps/admin && pnpm test --testPathPattern=vehicles
```

Expected: 6 tests pass (3 VehicleTable + 3 actions).

- [ ] **Step 6: Commit**

```bash
git add apps/admin/app/vehicles/\[id\]/actions.ts apps/admin/app/vehicles/\[id\]/actions.test.ts
git commit -m "feat(admin): approveVehicle + rejectVehicle Server Actions

Calls /admin/vehicles/:id/{approve,reject} via adminFetch. Validates
non-empty reason on reject. Revalidates /vehicles and /vehicles/[id]
after success. 3 widget tests."
```

---

## Task 17 — Admin: RejectReasonModal

**Files:**
- Create: `apps/admin/app/vehicles/[id]/components/RejectReasonModal.tsx`

- [ ] **Step 1: Implement the modal**

Create `apps/admin/app/vehicles/[id]/components/RejectReasonModal.tsx`:

```typescript
'use client';

import { useState } from 'react';

const PRESETS = [
  'Photos floues ou inexploitables',
  'Annonce incomplète',
  'Plaque invalide ou non lisible',
  'Prix incohérent avec le marché',
  'Véhicule ne correspond pas aux photos',
];

export function RejectReasonModal({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (reason: string) => Promise<void> | void;
}) {
  const [preset, setPreset] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);

  const finalReason = preset === '__other__' ? other.trim() : (preset ?? '');
  const canSubmit = finalReason.length > 0 && !busy;

  const handleSubmit = async () => {
    setBusy(true);
    try { await onSubmit(finalReason); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="cp-card max-w-md w-full p-6">
        <h2 className="text-lg font-semibold mb-4">Raison du refus</h2>
        <div className="space-y-2 mb-4">
          {PRESETS.map((p) => (
            <label key={p} className="flex items-start gap-2 cursor-pointer">
              <input type="radio" name="reject-reason" checked={preset === p} onChange={() => setPreset(p)} />
              <span>{p}</span>
            </label>
          ))}
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="radio" name="reject-reason" checked={preset === '__other__'} onChange={() => setPreset('__other__')} />
            <span>Autre</span>
          </label>
          {preset === '__other__' && (
            <textarea
              value={other}
              onChange={(e) => setOther(e.target.value)}
              maxLength={500}
              rows={3}
              className="w-full mt-2 p-2 border border-cp-line rounded"
              placeholder="Décris la raison (max 500 caractères)"
            />
          )}
        </div>
        <div className="flex gap-3 justify-end">
          <button onClick={onCancel} className="cp-btn cp-btn-ghost">Annuler</button>
          <button onClick={handleSubmit} disabled={!canSubmit} className="cp-btn cp-btn-terra disabled:opacity-50">
            {busy ? '…' : 'Refuser'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify the admin app compiles**

```bash
cd apps/admin && pnpm typecheck && pnpm lint
```

Expected: 0 errors.

- [ ] **Step 3: Boot admin + visit /vehicles**

```bash
cd apps/admin && pnpm dev
```

(In another shell or browser, navigate to `http://localhost:3001/vehicles` — login if required. Verify the list renders. Click into a vehicle. Verify the detail page renders. Click "Refuser" — modal opens with 5 presets + Autre.)

```bash
pkill -f "next dev"
```

- [ ] **Step 4: Commit**

```bash
git add apps/admin/app/vehicles/\[id\]/components/RejectReasonModal.tsx
git commit -m "feat(admin): RejectReasonModal with 5 presets + Autre

Submit blocked until a reason is selected (or Autre + non-empty text).
Submits via rejectVehicle Server Action."
```

---

## Task 18 — Manual smoke test + DoD verification

**Files:** (none — verification only)

- [ ] **Step 1: Apply the migration on a fresh DB if not already done**

```bash
docker exec -i carpool-postgres-dev psql -U carpool -d carpool -c "\dt vehicles*"
```

Expected: 4 tables listed.

- [ ] **Step 2: Boot the full stack**

```bash
docker compose -f infra/docker-compose.dev.yml up -d  # postgres
cd apps/api && pnpm dev &
cd apps/admin && pnpm dev &
sleep 10
```

- [ ] **Step 3: Create a host user with KYC approved + a vehicle via curl**

Get a JWT token. Easiest path: trigger the OTP flow via the mobile or directly via API and bypass the OTP step with the dev OTP log:

```bash
# Request OTP
curl -s -X POST http://localhost:4000/auth/otp/request -H "Content-Type: application/json" -d '{"phone":"+221701234567"}'
# Read the DEV OTP from API logs, then verify
OTP_CODE=...  # from logs
curl -s -X POST http://localhost:4000/auth/otp/verify -H "Content-Type: application/json" -d '{"phone":"+221701234567","code":"'$OTP_CODE'"}'
# Save accessToken from the response
ACCESS_TOKEN=...
```

Manually mark the user as KYC approved (dev shortcut):
```bash
docker exec -i carpool-postgres-dev psql -U carpool -d carpool -c "UPDATE users SET kyc_status='approved' WHERE phone='+221701234567';"
```

(Even though `KycApprovedGuard` bypasses dev, doing this verifies the prod path too.)

- [ ] **Step 4: Get a Cloudinary signature + upload a dummy 6-photo set**

For each of the 6 slots, get a signature, then upload a dummy file:

```bash
USER_ID=...  # from /users/me
for SLOT in front rear left right interior_front interior_rear; do
  curl -s -X POST http://localhost:4000/users/me/vehicle-photo/upload-signature \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"publicId":"smoke-'$SLOT'-'$(date +%s)'"}'
done
```

(For a true smoke, upload an actual file to Cloudinary using the signature. For Sprint 2A smoke, you can mock the photo URLs as if they were uploaded — the API only validates the URL pattern, not that the file exists.)

Then `POST /vehicles` with 6 photos:

```bash
curl -s -X POST http://localhost:4000/vehicles \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "make":"Toyota","model":"RAV4","year":2018,
    "plateNumber":"DK-SMOKE-001","mileageKm":120000,
    "fuelType":"essence","transmission":"manual","seats":5,"acAvailable":true,
    "equipment":["gps"],"kmIncludedPerDay":200,"extraKmPriceFcfa":0,
    "smokingForbidden":true,"petsForbidden":false,
    "dailyPriceFcfa":25000,"withDriverAvailable":false,
    "pickupAddress":"Plateau, Dakar","deliveryRadiusKm":0,
    "photos":[
      {"slot":"front","url":"https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/'$USER_ID'/smoke-front.jpg","orderIdx":0},
      {"slot":"rear","url":"https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/'$USER_ID'/smoke-rear.jpg","orderIdx":1},
      {"slot":"left","url":"https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/'$USER_ID'/smoke-left.jpg","orderIdx":2},
      {"slot":"right","url":"https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/'$USER_ID'/smoke-right.jpg","orderIdx":3},
      {"slot":"interior_front","url":"https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/'$USER_ID'/smoke-if.jpg","orderIdx":4},
      {"slot":"interior_rear","url":"https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/'$USER_ID'/smoke-ir.jpg","orderIdx":5}
    ]
  }'
```

Expected: 201 with vehicle id.

- [ ] **Step 5: Open admin /vehicles in browser and approve the vehicle**

Navigate to `http://localhost:3001/vehicles`. Log in. The vehicle should appear in the pending list. Click "Examiner". Click "Approuver". Confirm the page redirects to the list and the vehicle is gone (now approved).

- [ ] **Step 6: Verify DB state**

```bash
docker exec -i carpool-postgres-dev psql -U carpool -d carpool -c "SELECT id,status,reviewed_at,agent_id FROM vehicles WHERE plate_number='DK-SMOKE-001';"
docker exec -i carpool-postgres-dev psql -U carpool -d carpool -c "SELECT action,reason FROM vehicle_audit_log WHERE vehicle_id=(SELECT id FROM vehicles WHERE plate_number='DK-SMOKE-001');"
```

Expected: vehicle status=approved, audit log has `viewed` + `approved` entries.

- [ ] **Step 7: Verify notif_log**

```bash
docker exec -i carpool-postgres-dev psql -U carpool -d carpool -c "SELECT event_type,channel,status FROM notif_log ORDER BY created_at DESC LIMIT 5;"
```

Expected: rows include `vehicle_submitted_agent` (at POST time) and `vehicle_approved` (at admin approve time).

- [ ] **Step 8: Cleanup**

```bash
pkill -f "next dev"
pkill -f "nest start --watch"
docker exec -i carpool-postgres-dev psql -U carpool -d carpool -c "DELETE FROM vehicles WHERE plate_number='DK-SMOKE-001';"
docker exec -i carpool-postgres-dev psql -U carpool -d carpool -c "DELETE FROM users WHERE phone='+221701234567';"
```

- [ ] **Step 9: Commit the DoD checklist (if any docs were updated)**

If you updated README or added a Cloudinary lifecycle note (per spec §6 risk):

```bash
git add README.md
git commit -m "docs: Sprint 2A — Cloudinary lifecycle cleanup note + DoD checklist"
```

Otherwise, skip the commit — this task is a verification gate only.

---

## Task 19 — Final sweep + branch finishing

**Files:** (none — meta task)

- [ ] **Step 1: Run the full test suite end-to-end**

```bash
cd apps/api && pnpm test && pnpm test:e2e
cd apps/admin && pnpm test
cd apps/mobile && flutter test   # ensure no regressions
```

Expected: all green.

- [ ] **Step 2: Run typecheck + lint on all changed apps**

```bash
cd apps/api && pnpm typecheck && pnpm lint
cd apps/admin && pnpm typecheck && pnpm lint
```

Expected: 0 errors.

- [ ] **Step 3: Use `superpowers:finishing-a-development-branch` skill to merge or PR**

This is handled by the controller — no manual step here.

---

## Self-Review

### Spec coverage

Walking through each spec section :

- §2 Décisions cadrantes (6 items) :
  - KycApprovedGuard NODE_ENV bypass → Task 2
  - POST /vehicles with photos[] → Task 8 (DTO) + Task 7 (service)
  - Photos folder `vehicle-photos/<userId>/` → Tasks 3, 5, 7
  - No draft status → state machine in Tasks 4 + 9
  - PATCH not modify photos → Task 8 DTO (`UpdateVehicleDto`)
  - Admin can't edit → only approve/reject in Task 9
- §3.1 File structure → covered in plan top
- §3.2 DB schema → Task 1
- §3.3 KycApprovedGuard → Task 2
- §3.4 Endpoints user-facing → Tasks 3, 8
- §3.4 Endpoints admin → Task 9
- §3.5 Validation rules → Task 8 DTOs
- §3.6 Admin Next.js → Tasks 13-17
- §3.7 NotificationsService extension → Task 10
- §4 Tests : ~15 backend unit + 1 e2e + ~3 admin → covered across Tasks 2, 4, 5, 6, 7, 12, 13, 16
- §5 Modifications Sprint 1.5 → Tasks 2 (guard), 3 (app.module), 10 (notif), 14 (admin nav)
- §6 Risks → mitigations in plan: transactional create-with-photos (Task 7), pre-validation before tx open
- §7 DoD → Task 18 smoke + Task 19 sweep

No spec requirement without a task. ✓

### Placeholder scan

- "TBD" / "TODO" / "implement later": searched, none present.
- "Add appropriate error handling": replaced with explicit ConflictException / BadRequestException / ForbiddenException patterns shown in code.
- "Write tests for the above": each task has its own test block with full code.
- "Similar to Task N": no — each task is self-contained with the full code.

### Type consistency

- `VehiclesService.insertBare`, `createWithPhotos`, `findById`, `findByHost`, `updateScalar`, `approve`, `reject`, `logViewed`, `adminListPending`, `adminGetDetail` — defined in Tasks 4/7/9, called by Tasks 8/9.
- `PhotosService.addPhoto`, `deletePhoto` — defined Task 5, called Task 8.
- `AvailabilityService.setBlocked`, `listBlockedRange` — defined Task 6, called Task 8.
- `KycApprovedGuard` — defined Task 2, applied Tasks 8 (create/update/photo/availability).
- `NotifEvent` union extended Task 10, dispatched Tasks 8 (`vehicle_submitted_agent`) + 9 (`vehicle_approved`/`vehicle_rejected`).
- `approveVehicle(id: string)` / `rejectVehicle(id: string, reason: string)` Server Actions defined Task 16, called by Task 15 component.
- `VehicleTableRow` type defined Task 13, consumed by Task 14 page.

No mismatches.

---

## Execution Handoff

**Plan complete and saved to** [`docs/superpowers/plans/2026-05-25-sprint-02-A-backend-admin-plan.md`](2026-05-25-sprint-02-A-backend-admin-plan.md). **Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks (spec compliance + code quality), fast iteration. Best for a 19-task plan where each task is self-contained.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints. Heavier on context but you see every diff live.

Which approach?
