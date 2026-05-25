# Sprint 1.5 — Onboarding Profile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 3-step onboarding profile wizard (identity → photo → city+role) with per-step PATCH persistence and server-driven resume after app kill.

**Architecture:** Each wizard step is its own GoRouter route. The router guard reads `/users/me` via a Riverpod `FutureProvider` and runs `resolveProfileStep(user)` to pick the right route. Each "Continue" tap sends only its delta via `PATCH /users/me` then invalidates the provider so the guard reroutes when needed. The photo step uses a Cloudinary signed upload signed by a new `POST /users/me/photo/upload-signature` endpoint.

**Tech Stack:** Flutter 3.27 + Riverpod + GoRouter + Dio (mobile). NestJS 10 + Drizzle + class-validator (API). Cloudinary (signed direct upload). Google Places + Geocoding APIs (mobile only). image_cropper + geolocator + google_places_flutter (new Flutter deps).

**Spec:** [`../specs/2026-05-25-sprint-01-5-onboarding-profile-design.md`](../specs/2026-05-25-sprint-01-5-onboarding-profile-design.md)

---

## File Structure

### API (NestJS)

```
apps/api/src/
├── common/
│   └── cloudinary/                          (NEW directory)
│       ├── cloudinary.service.ts            (MOVED from kyc/)
│       └── cloudinary.module.ts             (NEW)
├── kyc/
│   ├── cloudinary.service.ts                (DELETED — moved)
│   ├── kyc.module.ts                        (MODIFY: import CloudinaryModule)
│   └── kyc.service.ts                       (MODIFY: import path)
└── users/
    ├── dto/
    │   ├── update-user.dto.ts               (MODIFY: add photoUrl)
    │   └── sign-photo-upload.dto.ts         (NEW)
    ├── users.controller.ts                  (MODIFY: add upload-signature endpoint)
    ├── users.service.ts                     (MODIFY: derive profileComplete + signProfilePhotoUpload)
    ├── users.service.spec.ts                (MODIFY: profileComplete + signature tests)
    └── users.module.ts                      (MODIFY: import CloudinaryModule)
```

### Mobile (Flutter)

```
apps/mobile/lib/
├── core/
│   ├── cloudinary/                          (NEW directory)
│   │   └── cloudinary_uploader.dart         (MOVED from features/kyc/data/)
│   └── router/
│       ├── routes.dart                      (MODIFY: replace onboardingProfile with 3 sub-routes)
│       └── app_router.dart                  (MODIFY: guard reads currentUserProvider)
└── features/
    ├── kyc/data/
    │   └── cloudinary_uploader.dart         (DELETED — moved, KYC imports new path)
    └── profile/
        ├── application/
        │   └── current_user_provider.dart   (NEW)
        ├── data/
        │   ├── users_repository.dart        (NEW: getMe, updateProfile, signPhotoUpload)
        │   ├── profile_photo_picker.dart    (NEW: image_picker + cropper + upload pipeline)
        │   └── profile_repository.dart      (DELETED — superseded by users_repository)
        ├── domain/
        │   ├── profile_step.dart            (NEW: enum + resolveProfileStep)
        │   └── user_me.dart                 (NEW: typed model for /users/me)
        └── presentation/
            ├── profile_edit_screen.dart     (DELETED — superseded by wizard steps)
            ├── profile_step_identity_screen.dart       (NEW)
            ├── profile_step_photo_screen.dart          (NEW)
            ├── profile_step_location_role_screen.dart  (NEW)
            └── widgets/
                ├── wizard_progress_indicator.dart      (NEW)
                ├── role_card.dart                      (NEW)
                └── city_picker.dart                    (NEW: geoloc + places autocomplete)
```

### Tests

```
apps/mobile/test/features/profile/
├── domain/profile_step_test.dart                                 (NEW: 6 cases)
└── presentation/
    ├── profile_step_identity_screen_test.dart                    (NEW)
    ├── profile_step_photo_screen_test.dart                       (NEW)
    └── profile_step_location_role_screen_test.dart               (NEW)

apps/mobile/integration_test/profile_wizard_test.dart             (NEW: happy path)
```

### Platform configs

```
apps/mobile/
├── pubspec.yaml                                          (MODIFY: 3 new deps)
├── ios/Runner/Info.plist                                 (MODIFY: NSLocationWhenInUseUsageDescription)
└── android/app/src/main/AndroidManifest.xml              (MODIFY: ACCESS_FINE_LOCATION)
```

---

## Task 1: Extract CloudinaryService to a shared common module

**Files:**
- Create: `apps/api/src/common/cloudinary/cloudinary.service.ts`
- Create: `apps/api/src/common/cloudinary/cloudinary.module.ts`
- Modify: `apps/api/src/kyc/kyc.module.ts`
- Modify: `apps/api/src/kyc/kyc.service.ts:5`
- Delete: `apps/api/src/kyc/cloudinary.service.ts`

- [ ] **Step 1: Verify current state with KYC tests passing**

Run: `cd apps/api && pnpm test --testPathPattern=kyc`
Expected: PASS (baseline before refactor)

- [ ] **Step 2: Create the new shared service file**

Create `apps/api/src/common/cloudinary/cloudinary.service.ts` with **identical content** to `apps/api/src/kyc/cloudinary.service.ts` (just moved location, same code):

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

- [ ] **Step 3: Create the CloudinaryModule**

Create `apps/api/src/common/cloudinary/cloudinary.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { CloudinaryService } from './cloudinary.service';

@Module({
  providers: [CloudinaryService],
  exports: [CloudinaryService],
})
export class CloudinaryModule {}
```

- [ ] **Step 4: Update KycModule to import CloudinaryModule**

Edit `apps/api/src/kyc/kyc.module.ts`. Remove `CloudinaryService` from the local `providers` array, add `CloudinaryModule` to `imports`. The exact change depends on the current file — read it first, then:

```typescript
// imports array gains CloudinaryModule:
imports: [CloudinaryModule, NotificationsModule],
// providers array loses CloudinaryService (now provided by CloudinaryModule)
providers: [KycService],
```

- [ ] **Step 5: Update the import path in kyc.service.ts**

In `apps/api/src/kyc/kyc.service.ts` line 5, change:
```typescript
import { CloudinaryService } from './cloudinary.service';
```
to:
```typescript
import { CloudinaryService } from '../common/cloudinary/cloudinary.service';
```

- [ ] **Step 6: Delete the old file**

```bash
rm apps/api/src/kyc/cloudinary.service.ts
```

- [ ] **Step 7: Verify nothing broke**

Run: `cd apps/api && pnpm typecheck && pnpm test --testPathPattern=kyc`
Expected: PASS (same KYC tests still green)

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/common apps/api/src/kyc/kyc.module.ts apps/api/src/kyc/kyc.service.ts
git rm apps/api/src/kyc/cloudinary.service.ts
git commit -m "refactor(api): extract CloudinaryService to common/cloudinary module

Lift the Cloudinary signing service out of the KYC feature so it can
be reused by the upcoming /users/me/photo/upload-signature endpoint."
```

---

## Task 2: Add `photoUrl` to UpdateUserDto

**Files:**
- Modify: `apps/api/src/users/dto/update-user.dto.ts`
- Modify: `apps/api/test/users.e2e-spec.ts` (or create `apps/api/test/users.e2e-spec.ts` if absent)

- [ ] **Step 1: Check whether a users e2e test file exists**

```bash
ls apps/api/test/ 2>&1
```

If `users.e2e-spec.ts` exists, modify it. If not, create a minimal one with the existing auth scaffolding (look at `apps/api/test/auth.e2e-spec.ts` for the pattern — same Nest test-module setup).

- [ ] **Step 2: Write the failing test**

In the users e2e spec, add a test for the new field. The test should authenticate, PATCH /users/me with photoUrl, then read /users/me and confirm photoUrl is persisted:

```typescript
it('PATCH /users/me accepts photoUrl and persists it', async () => {
  const { accessToken, userId } = await signInTestUser(app);  // helper similar to auth.e2e-spec.ts

  const res = await request(app.getHttpServer())
    .patch('/users/me')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ photoUrl: 'https://res.cloudinary.com/demo/image/upload/v1/carpool/profile-photos/abc.jpg' });
  expect(res.status).toBe(200);
  expect(res.body.photoUrl).toBe('https://res.cloudinary.com/demo/image/upload/v1/carpool/profile-photos/abc.jpg');
});

it('PATCH /users/me rejects photoUrl that is not a valid URL', async () => {
  const { accessToken } = await signInTestUser(app);
  const res = await request(app.getHttpServer())
    .patch('/users/me')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ photoUrl: 'not-a-url' });
  expect(res.status).toBe(400);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd apps/api && pnpm test:e2e --testPathPattern=users`
Expected: FAIL — both tests fail because `photoUrl` is not in the DTO (extra property rejected or simply ignored).

- [ ] **Step 4: Add the field to the DTO**

In `apps/api/src/users/dto/update-user.dto.ts`, add the imports and field:

```typescript
import { IsEnum, IsOptional, IsString, IsUrl, Length } from 'class-validator';

export class UpdateUserDto {
  @IsOptional() @IsString() @Length(1, 60) firstName?: string;
  @IsOptional() @IsString() @Length(1, 60) lastName?: string;
  @IsOptional() @IsString() @Length(1, 100) city?: string;
  @IsOptional() @IsEnum(['fr', 'en']) locale?: 'fr' | 'en';
  @IsOptional() @IsEnum(['host', 'guest', 'both']) role?: 'host' | 'guest' | 'both';
  @IsOptional() @IsString() @IsUrl({ require_protocol: true }) photoUrl?: string;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd apps/api && pnpm test:e2e --testPathPattern=users`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/users/dto/update-user.dto.ts apps/api/test/users.e2e-spec.ts
git commit -m "feat(api): accept photoUrl on PATCH /users/me

Validates as URL with protocol; persisted to users.photo_url column."
```

---

## Task 3: Derive `profileComplete` in `/users/me` response

**Files:**
- Modify: `apps/api/src/users/users.service.ts`
- Modify: `apps/api/src/users/users.service.spec.ts`
- Modify: `apps/api/test/users.e2e-spec.ts`

- [ ] **Step 1: Write the failing unit test**

Append to `apps/api/src/users/users.service.spec.ts`:

```typescript
describe('profileComplete derivation', () => {
  // These tests assume DB is reachable via @carpool/db (integration-style, matches existing pattern).
  // Each case inserts a user with specific fields, calls findById, asserts profileComplete.

  const cases = [
    { fields: {}, expected: false, label: 'all null' },
    { fields: { firstName: 'A' }, expected: false, label: 'only firstName' },
    { fields: { firstName: 'A', lastName: 'B' }, expected: false, label: 'name without photo' },
    { fields: { firstName: 'A', lastName: 'B', photoUrl: 'https://x/y.jpg' }, expected: false, label: 'name + photo, no city' },
    { fields: { firstName: 'A', lastName: 'B', photoUrl: 'https://x/y.jpg', city: 'Dakar' }, expected: false, label: 'missing role' },
    { fields: { firstName: 'A', lastName: 'B', photoUrl: 'https://x/y.jpg', city: 'Dakar', role: 'guest' }, expected: true, label: 'all set' },
  ];

  for (const c of cases) {
    it(`${c.label} → profileComplete=${c.expected}`, async () => {
      const { db, users } = await import('@carpool/db');
      const phone = '+221' + Math.floor(Math.random() * 1e9).toString().padStart(9, '0');
      const [row] = await db.insert(users).values({ phone, ...c.fields }).returning();
      try {
        const fetched = await service.findById(row.id);
        expect((fetched as any).profileComplete).toBe(c.expected);
      } finally {
        await db.delete(users).where(eq(users.id, row.id));
      }
    });
  }
});
```

Add the missing imports at the top of the spec file:
```typescript
import { eq } from 'drizzle-orm';
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && pnpm test --testPathPattern=users.service.spec`
Expected: FAIL — `profileComplete` is undefined on the returned row.

- [ ] **Step 3: Update `UsersService.findById` to derive the field**

In `apps/api/src/users/users.service.ts`, modify `findById`:

```typescript
async findById(id: string): Promise<UserRow & { profileComplete: boolean }> {
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!u) throw new NotFoundException();
  const profileComplete = !!(u.firstName && u.lastName && u.photoUrl && u.city && u.role);
  return { ...u, profileComplete };
}
```

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `cd apps/api && pnpm test --testPathPattern=users.service.spec`
Expected: PASS — all 6 cases.

- [ ] **Step 5: Add e2e test that verifies GET /users/me exposes profileComplete**

In `apps/api/test/users.e2e-spec.ts`:

```typescript
it('GET /users/me exposes profileComplete=false on fresh user', async () => {
  const { accessToken } = await signInTestUser(app);  // fresh user — no profile fields
  const res = await request(app.getHttpServer())
    .get('/users/me')
    .set('Authorization', `Bearer ${accessToken}`);
  expect(res.status).toBe(200);
  expect(res.body.profileComplete).toBe(false);
});

it('GET /users/me exposes profileComplete=true after all fields are set', async () => {
  const { accessToken } = await signInTestUser(app);
  await request(app.getHttpServer())
    .patch('/users/me')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ firstName: 'A', lastName: 'B', photoUrl: 'https://x/y.jpg', city: 'Dakar', role: 'guest' });

  const res = await request(app.getHttpServer())
    .get('/users/me')
    .set('Authorization', `Bearer ${accessToken}`);
  expect(res.body.profileComplete).toBe(true);
});
```

- [ ] **Step 6: Run e2e tests**

Run: `cd apps/api && pnpm test:e2e --testPathPattern=users`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/users/users.service.ts apps/api/src/users/users.service.spec.ts apps/api/test/users.e2e-spec.ts
git commit -m "feat(api): derive profileComplete in /users/me response

Mobile router uses this boolean directly so the two clients don't
duplicate the 5-field check."
```

---

## Task 4: New endpoint POST /users/me/photo/upload-signature

**Files:**
- Create: `apps/api/src/users/dto/sign-photo-upload.dto.ts`
- Modify: `apps/api/src/users/users.service.ts`
- Modify: `apps/api/src/users/users.controller.ts`
- Modify: `apps/api/src/users/users.module.ts`
- Modify: `apps/api/test/users.e2e-spec.ts`

- [ ] **Step 1: Write the failing e2e test**

In `apps/api/test/users.e2e-spec.ts`:

```typescript
it('POST /users/me/photo/upload-signature returns a signed payload', async () => {
  const { accessToken, userId } = await signInTestUser(app);
  const res = await request(app.getHttpServer())
    .post('/users/me/photo/upload-signature')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ publicId: 'avatar-123' });
  expect(res.status).toBe(201);
  expect(res.body.signature).toBeDefined();
  expect(res.body.timestamp).toBeDefined();
  expect(res.body.apiKey).toBeDefined();
  expect(res.body.cloudName).toBeDefined();
  expect(res.body.folder).toBe(`carpool/profile-photos/${userId}`);
  expect(res.body.publicId).toBe('avatar-123');
});

it('POST /users/me/photo/upload-signature rejects missing publicId', async () => {
  const { accessToken } = await signInTestUser(app);
  const res = await request(app.getHttpServer())
    .post('/users/me/photo/upload-signature')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({});
  expect(res.status).toBe(400);
});

it('POST /users/me/photo/upload-signature requires auth', async () => {
  const res = await request(app.getHttpServer())
    .post('/users/me/photo/upload-signature')
    .send({ publicId: 'avatar-123' });
  expect(res.status).toBe(401);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd apps/api && pnpm test:e2e --testPathPattern=users`
Expected: FAIL — endpoint doesn't exist (404 / route not mapped).

- [ ] **Step 3: Create the DTO**

Create `apps/api/src/users/dto/sign-photo-upload.dto.ts`:

```typescript
import { IsString, Length } from 'class-validator';

export class SignPhotoUploadDto {
  @IsString() @Length(1, 100) publicId!: string;
}
```

- [ ] **Step 4: Add the service method**

In `apps/api/src/users/users.service.ts`, inject `CloudinaryService` and add a method:

```typescript
import { CloudinaryService } from '../common/cloudinary/cloudinary.service';

@Injectable()
export class UsersService {
  constructor(private readonly cloudinary: CloudinaryService) {}

  // ... existing methods ...

  signProfilePhotoUpload(userId: string, publicId: string) {
    const folder = `carpool/profile-photos/${userId}`;
    return this.cloudinary.signUpload({ folder, publicId });
  }
}
```

- [ ] **Step 5: Add the controller route**

In `apps/api/src/users/users.controller.ts`, add:

```typescript
import { SignPhotoUploadDto } from './dto/sign-photo-upload.dto';

// inside @Controller('users') class:
@Post('me/photo/upload-signature')
signPhotoUpload(@Req() req: any, @Body() dto: SignPhotoUploadDto) {
  return this.users.signProfilePhotoUpload(req.user.userId, dto.publicId);
}
```

- [ ] **Step 6: Wire CloudinaryModule into UsersModule**

In `apps/api/src/users/users.module.ts`, add `CloudinaryModule` to `imports`:

```typescript
import { CloudinaryModule } from '../common/cloudinary/cloudinary.module';

@Module({
  imports: [CloudinaryModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `cd apps/api && pnpm test:e2e --testPathPattern=users`
Expected: PASS — all three signature tests green.

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/users/
git commit -m "feat(api): POST /users/me/photo/upload-signature

Returns a Cloudinary signed upload payload scoped to
carpool/profile-photos/<userId>. Mobile uploads the image directly
to Cloudinary, then sends the resulting URL via PATCH /users/me."
```

---

## Task 5: Mobile — ProfileStep enum and resolveProfileStep (TDD pure)

**Files:**
- Create: `apps/mobile/lib/features/profile/domain/profile_step.dart`
- Create: `apps/mobile/test/features/profile/domain/profile_step_test.dart`

- [ ] **Step 1: Write the failing test**

Create `apps/mobile/test/features/profile/domain/profile_step_test.dart`:

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/profile/domain/profile_step.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';

UserMe _userMe({String? firstName, String? lastName, String? photoUrl, String? city, String? role}) {
  return UserMe(
    id: 'u1', phone: '+221700000000', kycStatus: 'pending', locale: 'fr',
    firstName: firstName, lastName: lastName, photoUrl: photoUrl, city: city, role: role,
    profileComplete: !!(firstName != null && lastName != null && photoUrl != null && city != null && role != null),
  );
}

void main() {
  test('all null → identity', () {
    expect(resolveProfileStep(_userMe()), ProfileStep.identity);
  });

  test('only firstName → identity (lastName missing)', () {
    expect(resolveProfileStep(_userMe(firstName: 'A')), ProfileStep.identity);
  });

  test('firstName + lastName → photo', () {
    expect(resolveProfileStep(_userMe(firstName: 'A', lastName: 'B')), ProfileStep.photo);
  });

  test('identity + photo → locationRole', () {
    expect(resolveProfileStep(_userMe(firstName: 'A', lastName: 'B', photoUrl: 'https://x/y')), ProfileStep.locationRole);
  });

  test('identity + photo + city only → locationRole (role missing)', () {
    expect(resolveProfileStep(_userMe(firstName: 'A', lastName: 'B', photoUrl: 'https://x/y', city: 'Dakar')), ProfileStep.locationRole);
  });

  test('all set → complete', () {
    expect(resolveProfileStep(_userMe(firstName: 'A', lastName: 'B', photoUrl: 'https://x/y', city: 'Dakar', role: 'guest')), ProfileStep.complete);
  });
}
```

- [ ] **Step 2: Run test to verify it fails (file doesn't compile yet)**

Run: `cd apps/mobile && flutter test test/features/profile/domain/profile_step_test.dart`
Expected: FAIL — `UserMe` and `ProfileStep`/`resolveProfileStep` not defined.

- [ ] **Step 3: Create the UserMe domain class**

Create `apps/mobile/lib/features/profile/domain/user_me.dart`:

```dart
class UserMe {
  final String id;
  final String phone;
  final String? firstName;
  final String? lastName;
  final String? photoUrl;
  final String? city;
  final String? role;
  final String kycStatus;
  final String locale;
  final bool profileComplete;

  const UserMe({
    required this.id,
    required this.phone,
    required this.kycStatus,
    required this.locale,
    required this.profileComplete,
    this.firstName,
    this.lastName,
    this.photoUrl,
    this.city,
    this.role,
  });

  factory UserMe.fromJson(Map<String, dynamic> json) => UserMe(
    id: json['id'] as String,
    phone: json['phone'] as String,
    firstName: json['firstName'] as String?,
    lastName: json['lastName'] as String?,
    photoUrl: json['photoUrl'] as String?,
    city: json['city'] as String?,
    role: json['role'] as String?,
    kycStatus: json['kycStatus'] as String,
    locale: json['locale'] as String,
    profileComplete: json['profileComplete'] as bool,
  );
}
```

- [ ] **Step 4: Create the ProfileStep enum + resolver**

Create `apps/mobile/lib/features/profile/domain/profile_step.dart`:

```dart
import 'user_me.dart';

enum ProfileStep { identity, photo, locationRole, complete }

ProfileStep resolveProfileStep(UserMe u) {
  if (u.firstName == null || u.lastName == null) return ProfileStep.identity;
  if (u.photoUrl == null) return ProfileStep.photo;
  if (u.city == null || u.role == null) return ProfileStep.locationRole;
  return ProfileStep.complete;
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd apps/mobile && flutter test test/features/profile/domain/profile_step_test.dart`
Expected: PASS — all 6 cases green.

- [ ] **Step 6: Commit**

```bash
git add apps/mobile/lib/features/profile/domain apps/mobile/test/features/profile/domain
git commit -m "feat(mobile): ProfileStep enum + resolveProfileStep

Pure logic that decides which wizard step a user belongs on based on
which /users/me fields are filled. 6 test cases cover all the
meaningful gaps."
```

---

## Task 6: Mobile — UsersRepository (getMe, updateProfile, signPhotoUpload)

**Files:**
- Create: `apps/mobile/lib/features/profile/data/users_repository.dart`

- [ ] **Step 1: Create the repository**

Create `apps/mobile/lib/features/profile/data/users_repository.dart`:

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/providers.dart';
import '../domain/user_me.dart';

class CloudinarySignature {
  final String cloudName;
  final String apiKey;
  final String folder;
  final String publicId;
  final int timestamp;
  final String signature;
  const CloudinarySignature({
    required this.cloudName,
    required this.apiKey,
    required this.folder,
    required this.publicId,
    required this.timestamp,
    required this.signature,
  });
  factory CloudinarySignature.fromJson(Map<String, dynamic> j) => CloudinarySignature(
    cloudName: j['cloudName'] as String,
    apiKey: j['apiKey'] as String,
    folder: j['folder'] as String,
    publicId: j['publicId'] as String,
    timestamp: j['timestamp'] as int,
    signature: j['signature'] as String,
  );
}

class UsersRepository {
  final DioClient _dio;
  UsersRepository(this._dio);

  Future<UserMe> getMe() async {
    final res = await _dio.raw.get<Map<String, dynamic>>(ApiEndpoints.me);
    return UserMe.fromJson(res.data!);
  }

  Future<UserMe> updateProfile(Map<String, dynamic> patch) async {
    final res = await _dio.raw.patch<Map<String, dynamic>>(ApiEndpoints.me, data: patch);
    return UserMe.fromJson(res.data!);
  }

  Future<CloudinarySignature> signPhotoUpload(String publicId) async {
    final res = await _dio.raw.post<Map<String, dynamic>>(
      '/users/me/photo/upload-signature',
      data: {'publicId': publicId},
    );
    return CloudinarySignature.fromJson(res.data!);
  }
}

final usersRepositoryProvider = Provider<UsersRepository>(
  (ref) => UsersRepository(ref.watch(dioClientProvider)),
);
```

- [ ] **Step 2: Verify it compiles**

Run: `cd apps/mobile && flutter analyze lib/features/profile/data/users_repository.dart`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/lib/features/profile/data/users_repository.dart
git commit -m "feat(mobile): UsersRepository (getMe, updateProfile, signPhotoUpload)

Single Dio-backed gateway to the /users/me surface. Replaces the old
ProfileRepository (to be deleted in a later task)."
```

---

## Task 7: Mobile — currentUserProvider

**Files:**
- Create: `apps/mobile/lib/features/profile/application/current_user_provider.dart`

- [ ] **Step 1: Create the provider**

Create `apps/mobile/lib/features/profile/application/current_user_provider.dart`:

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../data/users_repository.dart';
import '../domain/user_me.dart';

final currentUserProvider = FutureProvider<UserMe>((ref) async {
  return ref.watch(usersRepositoryProvider).getMe();
});
```

- [ ] **Step 2: Verify it compiles**

Run: `cd apps/mobile && flutter analyze lib/features/profile/application/current_user_provider.dart`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/lib/features/profile/application/current_user_provider.dart
git commit -m "feat(mobile): currentUserProvider FutureProvider

Wraps GET /users/me. Router guards and screens watch this provider
to react to profile completeness changes."
```

---

## Task 8: Mobile — Add wizard routes and update router guard

**Files:**
- Modify: `apps/mobile/lib/core/router/routes.dart`
- Modify: `apps/mobile/lib/core/router/app_router.dart`

- [ ] **Step 1: Add the 3 step routes (keep onboardingProfile for backward-compat redirect)**

Edit `apps/mobile/lib/core/router/routes.dart`:

```dart
class Routes {
  static const splash = '/';
  static const authPhone = '/auth/phone';
  static const authOtp = '/auth/otp';
  static const onboardingProfile = '/onboarding/profile';  // kept as a parent path
  static const onboardingProfileIdentity = '/onboarding/profile/identity';
  static const onboardingProfilePhoto = '/onboarding/profile/photo';
  static const onboardingProfileLocationRole = '/onboarding/profile/location-role';
  static const onboardingKycIntro = '/onboarding/kyc';
  static const onboardingKycDocFront = '/onboarding/kyc/doc-front';
  static const onboardingKycDocBack = '/onboarding/kyc/doc-back';
  static const onboardingKycSelfie = '/onboarding/kyc/selfie';
  static const onboardingKycReview = '/onboarding/kyc/review';
  static const onboardingKycPending = '/onboarding/kyc/pending';
  static const home = '/home';
}
```

- [ ] **Step 2: Update the router guard and routes table**

Edit `apps/mobile/lib/core/router/app_router.dart`. Replace the guard's `AuthAuthenticated` branch and the routes list to use `currentUserProvider` + the new step routes:

```dart
import '../../features/profile/application/current_user_provider.dart';
import '../../features/profile/domain/profile_step.dart';
import '../../features/profile/presentation/profile_step_identity_screen.dart';
import '../../features/profile/presentation/profile_step_photo_screen.dart';
import '../../features/profile/presentation/profile_step_location_role_screen.dart';
```

Inside `routerProvider`, replace the `AuthAuthenticated` case in the `guard` with:

```dart
case AuthAuthenticated():
  final userAsync = ref.watch(currentUserProvider);
  return userAsync.when(
    loading: () => loc == Routes.splash ? null : Routes.splash,
    error: (_, __) => loc == Routes.splash ? null : Routes.splash,
    data: (u) {
      if (!u.profileComplete) {
        final step = resolveProfileStep(u);
        final target = switch (step) {
          ProfileStep.identity => Routes.onboardingProfileIdentity,
          ProfileStep.photo => Routes.onboardingProfilePhoto,
          ProfileStep.locationRole => Routes.onboardingProfileLocationRole,
          ProfileStep.complete => Routes.home, // unreachable but exhaustive
        };
        return loc == target ? null : target;
      }
      if (_skipKyc) return loc == Routes.home ? null : Routes.home;
      if (u.kycStatus == 'approved') return loc == Routes.home ? null : Routes.home;
      if (u.kycStatus == 'submitted') return loc == Routes.onboardingKycPending ? null : Routes.onboardingKycPending;
      return isOnboarding && !loc.startsWith('/onboarding/profile') ? null : Routes.onboardingKycIntro;
    },
  );
```

In the `routes` list, replace the old `Routes.onboardingProfile` GoRoute with the three new ones, and remove the import of `ProfileEditScreen`:

```dart
GoRoute(path: Routes.onboardingProfileIdentity, builder: (_, __) => const ProfileStepIdentityScreen()),
GoRoute(path: Routes.onboardingProfilePhoto, builder: (_, __) => const ProfileStepPhotoScreen()),
GoRoute(path: Routes.onboardingProfileLocationRole, builder: (_, __) => const ProfileStepLocationRoleScreen()),
```

Remove this line:
```dart
GoRoute(path: Routes.onboardingProfile, builder: (_, __) => const ProfileEditScreen()),
```

And this import:
```dart
import '../../features/profile/presentation/profile_edit_screen.dart';
```

- [ ] **Step 3: Verify compile (screens will fail to import until Task 10/13/15/17 create them)**

`flutter analyze` will fail at this point because the screen files don't exist. That's expected — proceed to the next task. We'll resolve compile errors as each screen is implemented.

Actually, to avoid a broken commit, create empty stub files now so the project compiles:

```bash
mkdir -p apps/mobile/lib/features/profile/presentation
```

Create `apps/mobile/lib/features/profile/presentation/profile_step_identity_screen.dart`:
```dart
import 'package:flutter/material.dart';
class ProfileStepIdentityScreen extends StatelessWidget {
  const ProfileStepIdentityScreen({super.key});
  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: Text('Identity (stub)')));
}
```

Create `apps/mobile/lib/features/profile/presentation/profile_step_photo_screen.dart`:
```dart
import 'package:flutter/material.dart';
class ProfileStepPhotoScreen extends StatelessWidget {
  const ProfileStepPhotoScreen({super.key});
  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: Text('Photo (stub)')));
}
```

Create `apps/mobile/lib/features/profile/presentation/profile_step_location_role_screen.dart`:
```dart
import 'package:flutter/material.dart';
class ProfileStepLocationRoleScreen extends StatelessWidget {
  const ProfileStepLocationRoleScreen({super.key});
  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: Text('Location+Role (stub)')));
}
```

- [ ] **Step 4: Verify analyze passes**

Run: `cd apps/mobile && flutter analyze`
Expected: 0 errors. Warnings about unused `ProfileEditScreen` (the file still exists but is no longer imported) are OK — Task 18 deletes it.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/lib/core/router apps/mobile/lib/features/profile/presentation/
git commit -m "feat(mobile): wizard routes + router guard reads currentUserProvider

3 stub screens added — replaced by real implementations in later tasks.
The guard now derives the destination route from resolveProfileStep on
the freshly fetched UserMe."
```

---

## Task 9: Mobile — Add pubspec dependencies + platform configs

**Files:**
- Modify: `apps/mobile/pubspec.yaml`
- Modify: `apps/mobile/ios/Runner/Info.plist`
- Modify: `apps/mobile/android/app/src/main/AndroidManifest.xml`

- [ ] **Step 1: Add the three Flutter packages**

Edit `apps/mobile/pubspec.yaml`. In the `dependencies:` section, add:

```yaml
  image_cropper: ^8.0.2
  geolocator: ^13.0.1
  google_places_flutter: ^2.0.8
```

- [ ] **Step 2: Run pub get**

Run: `cd apps/mobile && flutter pub get`
Expected: "Got dependencies!". If any plugin fails to resolve, drop one minor version and retry. If iOS build later breaks, add to `dependency_overrides` per [`memory/env-xcode15.md`](../../../.claude/projects/-Users-wilfriedhouedanou-Documents-projects-carPool/memory/env-xcode15.md).

- [ ] **Step 3: Add iOS location permission**

Edit `apps/mobile/ios/Runner/Info.plist`. Inside the top-level `<dict>`, add:

```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>carPool utilise ta position pour suggérer ta ville.</string>
```

Verify these keys are already present (KYC sprint should have added them):
- `NSCameraUsageDescription`
- `NSPhotoLibraryUsageDescription`

If either is missing, add:

```xml
<key>NSCameraUsageDescription</key>
<string>carPool a besoin de l'appareil photo pour ta photo de profil.</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>carPool a besoin d'accéder à tes photos pour ta photo de profil.</string>
```

- [ ] **Step 4: Add Android location permission**

Edit `apps/mobile/android/app/src/main/AndroidManifest.xml`. Inside the top `<manifest>` element, alongside any existing `<uses-permission>` tags, add:

```xml
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```

- [ ] **Step 5: Verify iOS pod install + analyze**

Run: `cd apps/mobile && flutter analyze && cd ios && pod install`
Expected: analyze 0 errors. pod install completes (may take a few minutes — adds the new native plugins).

- [ ] **Step 6: Commit**

```bash
git add apps/mobile/pubspec.yaml apps/mobile/pubspec.lock apps/mobile/ios apps/mobile/android
git commit -m "feat(mobile): add image_cropper, geolocator, google_places_flutter

Plus iOS location/camera/photo permission strings and Android
ACCESS_FINE_LOCATION."
```

---

## Task 10: Mobile — Move CloudinaryUploader to core/

**Files:**
- Create: `apps/mobile/lib/core/cloudinary/cloudinary_uploader.dart`
- Delete: `apps/mobile/lib/features/kyc/data/cloudinary_uploader.dart`
- Modify: any KYC files that import the old path

- [ ] **Step 1: Find current import sites**

Run: `cd apps/mobile && grep -rn "cloudinary_uploader" lib/ test/`
Expected output: at least one match in `lib/features/kyc/`. Record the list of files.

- [ ] **Step 2: Create the new file (identical content)**

Create `apps/mobile/lib/core/cloudinary/cloudinary_uploader.dart` with the same content as the existing `apps/mobile/lib/features/kyc/data/cloudinary_uploader.dart`:

```dart
import 'package:dio/dio.dart';

class CloudinaryUploader {
  final Dio _dio = Dio();

  Future<String> upload({
    required String filePath,
    required String cloudName,
    required String apiKey,
    required String folder,
    required String publicId,
    required int timestamp,
    required String signature,
  }) async {
    final form = FormData.fromMap({
      'file': await MultipartFile.fromFile(filePath),
      'api_key': apiKey,
      'folder': folder,
      'public_id': publicId,
      'timestamp': timestamp,
      'signature': signature,
    });
    final res = await _dio.post(
      'https://api.cloudinary.com/v1_1/$cloudName/image/upload',
      data: form,
    );
    return res.data['secure_url'] as String;
  }
}
```

- [ ] **Step 3: Update each KYC import**

In each file from Step 1, replace:
```dart
import '../data/cloudinary_uploader.dart';
```
with:
```dart
import '../../../core/cloudinary/cloudinary_uploader.dart';
```

(Adjust the `../` count based on the file's depth.)

- [ ] **Step 4: Delete the old file**

```bash
rm apps/mobile/lib/features/kyc/data/cloudinary_uploader.dart
```

- [ ] **Step 5: Verify analyze + KYC tests still pass**

Run: `cd apps/mobile && flutter analyze && flutter test test/features/kyc/`
Expected: 0 analyze errors. All KYC tests still green.

- [ ] **Step 6: Commit**

```bash
git add apps/mobile/lib/core/cloudinary apps/mobile/lib/features/kyc/
git commit -m "refactor(mobile): lift CloudinaryUploader to core/

Shared between KYC and the upcoming profile photo flow."
```

---

## Task 11: Mobile — WizardProgressIndicator widget

**Files:**
- Create: `apps/mobile/lib/features/profile/presentation/widgets/wizard_progress_indicator.dart`

- [ ] **Step 1: Create the widget**

Create `apps/mobile/lib/features/profile/presentation/widgets/wizard_progress_indicator.dart`:

```dart
import 'package:flutter/material.dart';

class WizardProgressIndicator extends StatelessWidget {
  final int currentStep;
  final int totalSteps;

  const WizardProgressIndicator({
    super.key,
    required this.currentStep,
    required this.totalSteps,
  });

  @override
  Widget build(BuildContext context) {
    final ratio = currentStep / totalSteps;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Étape $currentStep sur $totalSteps',
          style: Theme.of(context).textTheme.labelMedium,
        ),
        const SizedBox(height: 8),
        ClipRRect(
          borderRadius: BorderRadius.circular(2),
          child: LinearProgressIndicator(
            value: ratio,
            minHeight: 4,
            backgroundColor: Theme.of(context).colorScheme.surfaceContainerHighest,
            color: Theme.of(context).colorScheme.primary,
          ),
        ),
      ],
    );
  }
}
```

- [ ] **Step 2: Verify analyze**

Run: `cd apps/mobile && flutter analyze lib/features/profile/presentation/widgets/wizard_progress_indicator.dart`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/lib/features/profile/presentation/widgets/wizard_progress_indicator.dart
git commit -m "feat(mobile): WizardProgressIndicator widget"
```

---

## Task 12: Mobile — ProfileStepIdentityScreen + widget test

**Files:**
- Modify: `apps/mobile/lib/features/profile/presentation/profile_step_identity_screen.dart` (replaces stub)
- Create: `apps/mobile/test/features/profile/presentation/profile_step_identity_screen_test.dart`

- [ ] **Step 1: Write the failing widget test**

Create `apps/mobile/test/features/profile/presentation/profile_step_identity_screen_test.dart`:

```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/profile/application/current_user_provider.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:carpool_mobile/features/profile/presentation/profile_step_identity_screen.dart';

class _MockRepo extends Mock implements UsersRepository {}

UserMe _emptyUser() => const UserMe(
  id: 'u1', phone: '+221700000000', kycStatus: 'pending', locale: 'fr', profileComplete: false,
);

void main() {
  late _MockRepo repo;

  setUp(() {
    repo = _MockRepo();
    when(() => repo.getMe()).thenAnswer((_) async => _emptyUser());
  });

  testWidgets('Continue button is disabled when fields are empty', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: ProfileStepIdentityScreen()),
    ));
    await tester.pumpAndSettle();
    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNull);
  });

  testWidgets('Continue button becomes enabled when both names are filled', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: ProfileStepIdentityScreen()),
    ));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('first-name-field')), 'Wilfried');
    await tester.enterText(find.byKey(const Key('last-name-field')), 'Houedanou');
    await tester.pump();

    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNotNull);
  });

  testWidgets('Tapping Continue calls updateProfile with the right delta', (tester) async {
    when(() => repo.updateProfile(any())).thenAnswer((_) async => _emptyUser());

    await tester.pumpWidget(ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: ProfileStepIdentityScreen()),
    ));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('first-name-field')), 'Wilfried');
    await tester.enterText(find.byKey(const Key('last-name-field')), 'Houedanou');
    await tester.tap(find.byType(ElevatedButton));
    await tester.pump();

    verify(() => repo.updateProfile({'firstName': 'Wilfried', 'lastName': 'Houedanou'})).called(1);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/mobile && flutter test test/features/profile/presentation/profile_step_identity_screen_test.dart`
Expected: FAIL — stub screen doesn't have the form.

- [ ] **Step 3: Implement the real screen**

Replace `apps/mobile/lib/features/profile/presentation/profile_step_identity_screen.dart`:

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/current_user_provider.dart';
import '../data/users_repository.dart';
import 'widgets/wizard_progress_indicator.dart';

class ProfileStepIdentityScreen extends ConsumerStatefulWidget {
  const ProfileStepIdentityScreen({super.key});
  @override
  ConsumerState<ProfileStepIdentityScreen> createState() => _State();
}

class _State extends ConsumerState<ProfileStepIdentityScreen> {
  final _firstName = TextEditingController();
  final _lastName = TextEditingController();
  bool _busy = false;
  String? _error;
  bool _hydrated = false;

  @override
  Widget build(BuildContext context) {
    final userAsync = ref.watch(currentUserProvider);

    userAsync.whenData((u) {
      if (!_hydrated) {
        _firstName.text = u.firstName ?? '';
        _lastName.text = u.lastName ?? '';
        _hydrated = true;
      }
    });

    final canContinue = _firstName.text.trim().isNotEmpty && _lastName.text.trim().isNotEmpty;

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const WizardProgressIndicator(currentStep: 1, totalSteps: 3),
              const SizedBox(height: 24),
              Text("Comment t'appelles-tu ?", style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 8),
              Text(
                'Ton vrai prénom et nom — c\'est ce que verront les autres utilisateurs.',
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 24),
              TextField(
                key: const Key('first-name-field'),
                controller: _firstName,
                decoration: const InputDecoration(labelText: 'Prénom'),
                maxLength: 60,
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('last-name-field'),
                controller: _lastName,
                decoration: const InputDecoration(labelText: 'Nom'),
                maxLength: 60,
                onChanged: (_) => setState(() {}),
              ),
              if (_error != null) Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text(_error!, style: const TextStyle(color: Colors.red)),
              ),
              const Spacer(),
              ElevatedButton(
                onPressed: (canContinue && !_busy) ? _submit : null,
                child: Text(_busy ? 'Enregistrement…' : 'Continuer'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _submit() async {
    setState(() { _busy = true; _error = null; });
    try {
      await ref.read(usersRepositoryProvider).updateProfile({
        'firstName': _firstName.text.trim(),
        'lastName': _lastName.text.trim(),
      });
      ref.invalidate(currentUserProvider);
    } catch (_) {
      setState(() { _error = 'Connexion impossible — réessaye.'; _busy = false; });
    }
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/mobile && flutter test test/features/profile/presentation/profile_step_identity_screen_test.dart`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/lib/features/profile/presentation/profile_step_identity_screen.dart apps/mobile/test/features/profile/presentation/profile_step_identity_screen_test.dart
git commit -m "feat(mobile): ProfileStepIdentityScreen (step 1) + widget tests

Hydrates from currentUserProvider, validates non-empty fields,
PATCH /users/me {firstName, lastName} then invalidates the provider
so the router redirects to step 2."
```

---

## Task 13: Mobile — ProfilePhotoPicker helper

**Files:**
- Create: `apps/mobile/lib/features/profile/data/profile_photo_picker.dart`

- [ ] **Step 1: Create the helper**

Create `apps/mobile/lib/features/profile/data/profile_photo_picker.dart`:

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_cropper/image_cropper.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/cloudinary/cloudinary_uploader.dart';
import 'users_repository.dart';

class ProfilePhotoPicker {
  final UsersRepository _users;
  final ImagePicker _picker;
  final CloudinaryUploader _uploader;
  final ImageCropper _cropper;

  ProfilePhotoPicker({
    required UsersRepository users,
    ImagePicker? picker,
    CloudinaryUploader? uploader,
    ImageCropper? cropper,
  })  : _users = users,
        _picker = picker ?? ImagePicker(),
        _uploader = uploader ?? CloudinaryUploader(),
        _cropper = cropper ?? ImageCropper();

  /// Returns the Cloudinary secure_url of the uploaded image, or null if the
  /// user cancelled the picker or the crop. Throws on upload/network errors.
  Future<String?> pickAndUpload({required ImageSource source}) async {
    final picked = await _picker.pickImage(source: source, imageQuality: 90);
    if (picked == null) return null;

    final cropped = await _cropper.cropImage(
      sourcePath: picked.path,
      aspectRatio: const CropAspectRatio(ratioX: 1, ratioY: 1),
      uiSettings: [
        AndroidUiSettings(toolbarTitle: 'Recadrer', lockAspectRatio: true),
        IOSUiSettings(title: 'Recadrer', aspectRatioLockEnabled: true),
      ],
    );
    if (cropped == null) return null;

    final publicId = 'avatar-${DateTime.now().millisecondsSinceEpoch}';
    final sig = await _users.signPhotoUpload(publicId);
    return _uploader.upload(
      filePath: cropped.path,
      cloudName: sig.cloudName,
      apiKey: sig.apiKey,
      folder: sig.folder,
      publicId: sig.publicId,
      timestamp: sig.timestamp,
      signature: sig.signature,
    );
  }
}

final profilePhotoPickerProvider = Provider<ProfilePhotoPicker>(
  (ref) => ProfilePhotoPicker(users: ref.watch(usersRepositoryProvider)),
);
```

- [ ] **Step 2: Verify analyze**

Run: `cd apps/mobile && flutter analyze lib/features/profile/data/profile_photo_picker.dart`
Expected: 0 errors. (If image_cropper API differs, adjust per its docs — versions in this plan target 8.0.x.)

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/lib/features/profile/data/profile_photo_picker.dart
git commit -m "feat(mobile): ProfilePhotoPicker (pick + crop 1:1 + Cloudinary upload)

Single helper that returns the secure URL or null on user-cancel.
Mockable via constructor params for widget tests."
```

---

## Task 14: Mobile — ProfileStepPhotoScreen + widget test

**Files:**
- Modify: `apps/mobile/lib/features/profile/presentation/profile_step_photo_screen.dart` (replaces stub)
- Create: `apps/mobile/test/features/profile/presentation/profile_step_photo_screen_test.dart`

- [ ] **Step 1: Write the failing widget test**

Create `apps/mobile/test/features/profile/presentation/profile_step_photo_screen_test.dart`:

```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:image_picker/image_picker.dart';
import 'package:carpool_mobile/features/profile/application/current_user_provider.dart';
import 'package:carpool_mobile/features/profile/data/profile_photo_picker.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:carpool_mobile/features/profile/presentation/profile_step_photo_screen.dart';

class _MockPicker extends Mock implements ProfilePhotoPicker {}
class _MockRepo extends Mock implements UsersRepository {}

UserMe _userWithName({String? photoUrl}) => UserMe(
  id: 'u1', phone: '+221700000000', kycStatus: 'pending', locale: 'fr',
  firstName: 'A', lastName: 'B', photoUrl: photoUrl, profileComplete: false,
);

void main() {
  late _MockPicker picker;
  late _MockRepo repo;

  setUpAll(() {
    registerFallbackValue(ImageSource.gallery);
  });

  setUp(() {
    picker = _MockPicker();
    repo = _MockRepo();
    when(() => repo.getMe()).thenAnswer((_) async => _userWithName());
  });

  testWidgets('Continue button disabled when no photo uploaded yet', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [
        usersRepositoryProvider.overrideWithValue(repo),
        profilePhotoPickerProvider.overrideWithValue(picker),
      ],
      child: const MaterialApp(home: ProfileStepPhotoScreen()),
    ));
    await tester.pumpAndSettle();
    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNull);
  });

  testWidgets('Tapping avatar then picking via gallery uploads and enables Continue', (tester) async {
    when(() => picker.pickAndUpload(source: any(named: 'source')))
        .thenAnswer((_) async => 'https://cdn.example/avatar.jpg');
    when(() => repo.updateProfile({'photoUrl': 'https://cdn.example/avatar.jpg'}))
        .thenAnswer((_) async => _userWithName(photoUrl: 'https://cdn.example/avatar.jpg'));

    await tester.pumpWidget(ProviderScope(
      overrides: [
        usersRepositoryProvider.overrideWithValue(repo),
        profilePhotoPickerProvider.overrideWithValue(picker),
      ],
      child: const MaterialApp(home: ProfileStepPhotoScreen()),
    ));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('avatar-placeholder')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('source-gallery')));
    await tester.pumpAndSettle();

    verify(() => picker.pickAndUpload(source: ImageSource.gallery)).called(1);
    verify(() => repo.updateProfile({'photoUrl': 'https://cdn.example/avatar.jpg'})).called(1);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/mobile && flutter test test/features/profile/presentation/profile_step_photo_screen_test.dart`
Expected: FAIL.

- [ ] **Step 3: Implement the real screen**

Replace `apps/mobile/lib/features/profile/presentation/profile_step_photo_screen.dart`:

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import '../application/current_user_provider.dart';
import '../data/profile_photo_picker.dart';
import '../data/users_repository.dart';
import 'widgets/wizard_progress_indicator.dart';

class ProfileStepPhotoScreen extends ConsumerStatefulWidget {
  const ProfileStepPhotoScreen({super.key});
  @override
  ConsumerState<ProfileStepPhotoScreen> createState() => _State();
}

class _State extends ConsumerState<ProfileStepPhotoScreen> {
  String? _localPhotoUrl;
  bool _uploading = false;
  String? _error;

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider).valueOrNull;
    final displayedPhoto = _localPhotoUrl ?? user?.photoUrl;

    return Scaffold(
      appBar: AppBar(leading: const BackButton()),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const WizardProgressIndicator(currentStep: 2, totalSteps: 3),
              const SizedBox(height: 24),
              Text('Ajoute ta photo', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 8),
              Text(
                'Une vraie photo rassure tes futurs locataires et hôtes.',
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 32),
              Center(
                child: GestureDetector(
                  key: const Key('avatar-placeholder'),
                  onTap: _uploading ? null : _openPicker,
                  child: CircleAvatar(
                    radius: 100,
                    backgroundImage: displayedPhoto != null ? NetworkImage(displayedPhoto) : null,
                    child: displayedPhoto == null
                        ? const Icon(Icons.camera_alt, size: 48)
                        : (_uploading ? const CircularProgressIndicator() : null),
                  ),
                ),
              ),
              if (_error != null) Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Text(_error!, style: const TextStyle(color: Colors.red), textAlign: TextAlign.center),
              ),
              const Spacer(),
              ElevatedButton(
                onPressed: (displayedPhoto != null && !_uploading) ? _continue : null,
                child: const Text('Continuer'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openPicker() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              key: const Key('source-camera'),
              leading: const Icon(Icons.camera_alt),
              title: const Text('Prendre une photo'),
              onTap: () { Navigator.pop(ctx); _pick(ImageSource.camera); },
            ),
            ListTile(
              key: const Key('source-gallery'),
              leading: const Icon(Icons.photo),
              title: const Text('Choisir depuis la galerie'),
              onTap: () { Navigator.pop(ctx); _pick(ImageSource.gallery); },
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _pick(ImageSource source) async {
    setState(() { _uploading = true; _error = null; });
    try {
      final url = await ref.read(profilePhotoPickerProvider).pickAndUpload(source: source);
      if (url == null) {
        setState(() { _uploading = false; });
        return;
      }
      await ref.read(usersRepositoryProvider).updateProfile({'photoUrl': url});
      ref.invalidate(currentUserProvider);
      setState(() { _localPhotoUrl = url; _uploading = false; });
    } catch (_) {
      setState(() { _error = 'Échec de l\'upload — réessaye.'; _uploading = false; });
    }
  }

  void _continue() {
    // Navigation handled by router guard — invalidating currentUserProvider above triggers the redirect.
    ref.invalidate(currentUserProvider);
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/mobile && flutter test test/features/profile/presentation/profile_step_photo_screen_test.dart`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/lib/features/profile/presentation/profile_step_photo_screen.dart apps/mobile/test/features/profile/presentation/profile_step_photo_screen_test.dart
git commit -m "feat(mobile): ProfileStepPhotoScreen (step 2) + widget tests

Bottom sheet camera/gallery → crop 1:1 → Cloudinary upload → PATCH
photoUrl. Errors surface inline with retry available via re-tap."
```

---

## Task 15: Mobile — RoleCard widget

**Files:**
- Create: `apps/mobile/lib/features/profile/presentation/widgets/role_card.dart`

- [ ] **Step 1: Create the widget**

Create `apps/mobile/lib/features/profile/presentation/widgets/role_card.dart`:

```dart
import 'package:flutter/material.dart';

class RoleCard extends StatelessWidget {
  final String icon;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  const RoleCard({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: selected ? scheme.primary : scheme.outlineVariant,
            width: selected ? 2 : 1,
          ),
          color: selected ? scheme.primaryContainer.withValues(alpha: 0.3) : null,
        ),
        child: Row(
          children: [
            Text(icon, style: const TextStyle(fontSize: 28)),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(subtitle, style: Theme.of(context).textTheme.bodySmall),
                ],
              ),
            ),
            if (selected) Icon(Icons.check_circle, color: scheme.primary),
          ],
        ),
      ),
    );
  }
}
```

- [ ] **Step 2: Verify analyze**

Run: `cd apps/mobile && flutter analyze lib/features/profile/presentation/widgets/role_card.dart`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/lib/features/profile/presentation/widgets/role_card.dart
git commit -m "feat(mobile): RoleCard widget (tap-to-select with selected state)"
```

---

## Task 16: Mobile — CityPicker widget

**Files:**
- Create: `apps/mobile/lib/features/profile/presentation/widgets/city_picker.dart`

- [ ] **Step 1: Create the widget**

Create `apps/mobile/lib/features/profile/presentation/widgets/city_picker.dart`:

```dart
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:google_places_flutter/google_places_flutter.dart';
import 'package:google_places_flutter/model/prediction.dart';
import 'package:dio/dio.dart';

const _googleApiKey = String.fromEnvironment('GOOGLE_PLACES_API_KEY');
const _aofCountries = ['sn', 'ci', 'bj', 'tg', 'gh', 'bf', 'ml', 'ne'];

class CityPicker extends StatefulWidget {
  final ValueChanged<String> onCitySelected;
  final String? initialCity;

  const CityPicker({super.key, required this.onCitySelected, this.initialCity});

  @override
  State<CityPicker> createState() => _CityPickerState();
}

class _CityPickerState extends State<CityPicker> {
  String? _gpsDetectedCity;
  bool _checkingGps = true;
  String? _selectedCity;
  final _textController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _selectedCity = widget.initialCity;
    _textController.text = widget.initialCity ?? '';
    _tryGps();
  }

  Future<void> _tryGps() async {
    try {
      final perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        setState(() => _checkingGps = false);
        return;
      }
      final pos = await Geolocator.getCurrentPosition().timeout(const Duration(seconds: 5));
      final city = await _reverseGeocode(pos.latitude, pos.longitude);
      setState(() {
        _gpsDetectedCity = city;
        _checkingGps = false;
      });
    } catch (_) {
      setState(() => _checkingGps = false);
    }
  }

  Future<String?> _reverseGeocode(double lat, double lng) async {
    if (_googleApiKey.isEmpty) return null;
    try {
      final res = await Dio().get<Map<String, dynamic>>(
        'https://maps.googleapis.com/maps/api/geocode/json',
        queryParameters: {
          'latlng': '$lat,$lng',
          'key': _googleApiKey,
          'result_type': 'locality',
        },
      );
      final results = res.data?['results'] as List?;
      if (results == null || results.isEmpty) return null;
      final comps = (results.first as Map)['address_components'] as List;
      final locality = comps.firstWhere(
        (c) => (c['types'] as List).contains('locality'),
        orElse: () => null,
      );
      return locality == null ? null : locality['long_name'] as String;
    } catch (_) {
      return null;
    }
  }

  void _select(String city) {
    setState(() {
      _selectedCity = city;
      _textController.text = city;
    });
    widget.onCitySelected(city);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_checkingGps)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Row(children: [
              SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
              SizedBox(width: 12),
              Text('Détection de ta ville…'),
            ]),
          )
        else if (_gpsDetectedCity != null)
          Card(
            child: ListTile(
              leading: const Icon(Icons.location_on),
              title: Text('Ville détectée : $_gpsDetectedCity'),
              trailing: _selectedCity == _gpsDetectedCity
                  ? const Icon(Icons.check_circle, color: Colors.green)
                  : null,
              onTap: () => _select(_gpsDetectedCity!),
            ),
          ),
        const SizedBox(height: 12),
        if (_googleApiKey.isEmpty)
          TextField(
            key: const Key('city-text-field'),
            controller: _textController,
            decoration: const InputDecoration(labelText: 'Ville'),
            onChanged: _select,
          )
        else
          GooglePlaceAutoCompleteTextField(
            textEditingController: _textController,
            googleAPIKey: _googleApiKey,
            inputDecoration: const InputDecoration(labelText: 'Ville'),
            countries: _aofCountries,
            itemClick: (Prediction p) => _select(p.description ?? ''),
          ),
      ],
    );
  }
}
```

- [ ] **Step 2: Verify analyze**

Run: `cd apps/mobile && flutter analyze lib/features/profile/presentation/widgets/city_picker.dart`
Expected: 0 errors. If `google_places_flutter` API differs from this snippet (versions can be quirky), adjust to the package's current widget signature.

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/lib/features/profile/presentation/widgets/city_picker.dart
git commit -m "feat(mobile): CityPicker (GPS detection + Google Places autocomplete)

Tries GPS first, falls back silently if permission denied. Places
autocomplete restricted to the 8 AOF countries."
```

---

## Task 17: Mobile — ProfileStepLocationRoleScreen + widget test

**Files:**
- Modify: `apps/mobile/lib/features/profile/presentation/profile_step_location_role_screen.dart` (replaces stub)
- Create: `apps/mobile/test/features/profile/presentation/profile_step_location_role_screen_test.dart`

- [ ] **Step 1: Write the failing widget test**

Create `apps/mobile/test/features/profile/presentation/profile_step_location_role_screen_test.dart`:

```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/profile/application/current_user_provider.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:carpool_mobile/features/profile/presentation/profile_step_location_role_screen.dart';

class _MockRepo extends Mock implements UsersRepository {}

UserMe _userReadyForStep3() => const UserMe(
  id: 'u1', phone: '+221700000000', kycStatus: 'pending', locale: 'fr',
  firstName: 'A', lastName: 'B', photoUrl: 'https://x/y', profileComplete: false,
);

void main() {
  late _MockRepo repo;

  setUp(() {
    repo = _MockRepo();
    when(() => repo.getMe()).thenAnswer((_) async => _userReadyForStep3());
  });

  testWidgets('Finish disabled until both city and role selected', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: ProfileStepLocationRoleScreen()),
    ));
    await tester.pumpAndSettle();

    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNull);
  });

  testWidgets('Selecting role and entering city enables Finish', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: ProfileStepLocationRoleScreen()),
    ));
    await tester.pumpAndSettle();

    // Without a Google Places key in test env, the CityPicker falls back to a plain TextField with key 'city-text-field'.
    await tester.enterText(find.byKey(const Key('city-text-field')), 'Dakar');
    await tester.tap(find.byKey(const Key('role-card-guest')));
    await tester.pump();

    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNotNull);
  });

  testWidgets('Tapping Finish patches with city + role', (tester) async {
    when(() => repo.updateProfile(any())).thenAnswer((_) async => _userReadyForStep3());

    await tester.pumpWidget(ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: ProfileStepLocationRoleScreen()),
    ));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('city-text-field')), 'Dakar');
    await tester.tap(find.byKey(const Key('role-card-host')));
    await tester.pump();
    await tester.tap(find.byType(ElevatedButton));
    await tester.pump();

    verify(() => repo.updateProfile({'city': 'Dakar', 'role': 'host'})).called(1);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/mobile && flutter test test/features/profile/presentation/profile_step_location_role_screen_test.dart`
Expected: FAIL.

- [ ] **Step 3: Implement the real screen**

Replace `apps/mobile/lib/features/profile/presentation/profile_step_location_role_screen.dart`:

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/current_user_provider.dart';
import '../data/users_repository.dart';
import 'widgets/city_picker.dart';
import 'widgets/role_card.dart';
import 'widgets/wizard_progress_indicator.dart';

class ProfileStepLocationRoleScreen extends ConsumerStatefulWidget {
  const ProfileStepLocationRoleScreen({super.key});
  @override
  ConsumerState<ProfileStepLocationRoleScreen> createState() => _State();
}

class _State extends ConsumerState<ProfileStepLocationRoleScreen> {
  String? _city;
  String? _role;
  bool _busy = false;
  String? _error;

  @override
  Widget build(BuildContext context) {
    final canFinish = (_city != null && _city!.isNotEmpty) && _role != null && !_busy;

    return Scaffold(
      appBar: AppBar(leading: const BackButton()),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const WizardProgressIndicator(currentStep: 3, totalSteps: 3),
              const SizedBox(height: 24),
              Text('Où es-tu et que cherches-tu ?', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 24),
              Text('Ta ville', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              CityPicker(onCitySelected: (c) => setState(() => _city = c)),
              const SizedBox(height: 24),
              Text('Tu es...', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              RoleCard(
                key: const Key('role-card-guest'),
                icon: '🚗',
                title: 'Je veux louer',
                subtitle: 'Trouver une voiture pour mes déplacements',
                selected: _role == 'guest',
                onTap: () => setState(() => _role = 'guest'),
              ),
              const SizedBox(height: 12),
              RoleCard(
                key: const Key('role-card-host'),
                icon: '🔑',
                title: 'Je propose ma voiture',
                subtitle: 'Mettre ma voiture en location quand je ne l\'utilise pas',
                selected: _role == 'host',
                onTap: () => setState(() => _role = 'host'),
              ),
              const SizedBox(height: 12),
              RoleCard(
                key: const Key('role-card-both'),
                icon: '🔄',
                title: 'Les deux',
                subtitle: 'Louer et proposer ma voiture',
                selected: _role == 'both',
                onTap: () => setState(() => _role = 'both'),
              ),
              if (_error != null) Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Text(_error!, style: const TextStyle(color: Colors.red)),
              ),
              const SizedBox(height: 24),
              ElevatedButton(
                onPressed: canFinish ? _finish : null,
                child: Text(_busy ? 'Enregistrement…' : 'Terminer'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _finish() async {
    setState(() { _busy = true; _error = null; });
    try {
      await ref.read(usersRepositoryProvider).updateProfile({'city': _city, 'role': _role});
      ref.invalidate(currentUserProvider);
    } catch (_) {
      setState(() { _error = 'Connexion impossible — réessaye.'; _busy = false; });
    }
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/mobile && flutter test test/features/profile/presentation/profile_step_location_role_screen_test.dart`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/lib/features/profile/presentation/profile_step_location_role_screen.dart apps/mobile/test/features/profile/presentation/profile_step_location_role_screen_test.dart
git commit -m "feat(mobile): ProfileStepLocationRoleScreen (step 3) + widget tests

CityPicker + 3 RoleCards. PATCH /users/me {city, role} on Finish then
invalidates currentUserProvider so the router exits onboarding."
```

---

## Task 18: Mobile — Remove old ProfileEditScreen and ProfileRepository

**Files:**
- Delete: `apps/mobile/lib/features/profile/presentation/profile_edit_screen.dart`
- Delete: `apps/mobile/lib/features/profile/data/profile_repository.dart`

- [ ] **Step 1: Verify no remaining imports**

Run: `cd apps/mobile && grep -rn "profile_edit_screen\|profile_repository\.dart\|profileRepositoryProvider\|ProfileEditScreen\|ProfileRepository" lib/ test/`
Expected: no matches. If any match remains, update those callsites to use `UsersRepository` from `apps/mobile/lib/features/profile/data/users_repository.dart` first.

- [ ] **Step 2: Delete the files**

```bash
rm apps/mobile/lib/features/profile/presentation/profile_edit_screen.dart
rm apps/mobile/lib/features/profile/data/profile_repository.dart
```

- [ ] **Step 3: Verify analyze + all existing tests still pass**

Run: `cd apps/mobile && flutter analyze && flutter test`
Expected: 0 analyze errors. All tests green.

- [ ] **Step 4: Commit**

```bash
git add -A apps/mobile/lib/features/profile/
git commit -m "refactor(mobile): remove legacy ProfileEditScreen and ProfileRepository

Replaced by the 3-step wizard and UsersRepository."
```

---

## Task 19: Mobile — Integration test for full wizard happy path

**Files:**
- Create: `apps/mobile/integration_test/profile_wizard_test.dart`

- [ ] **Step 1: Inspect the existing integration test scaffolding**

Run: `cd apps/mobile && ls integration_test/ && cat integration_test/*.dart 2>/dev/null | head -40`

This shows whatever auth-related integration tests exist and how Dio is intercepted. Adapt the pattern below to match.

- [ ] **Step 2: Write the integration test**

Create `apps/mobile/integration_test/profile_wizard_test.dart`:

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/app.dart';
import 'package:carpool_mobile/features/auth/application/auth_controller.dart';
import 'package:carpool_mobile/features/auth/domain/auth_state.dart';
import 'package:carpool_mobile/features/profile/application/current_user_provider.dart';
import 'package:carpool_mobile/features/profile/data/profile_photo_picker.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:image_picker/image_picker.dart';

class _MockRepo extends Mock implements UsersRepository {}
class _MockPicker extends Mock implements ProfilePhotoPicker {}

UserMe _user({String? firstName, String? lastName, String? photoUrl, String? city, String? role}) {
  final complete = firstName != null && lastName != null && photoUrl != null && city != null && role != null;
  return UserMe(
    id: 'u1', phone: '+221700000000', kycStatus: 'pending', locale: 'fr',
    firstName: firstName, lastName: lastName, photoUrl: photoUrl, city: city, role: role,
    profileComplete: complete,
  );
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() => registerFallbackValue(ImageSource.gallery));

  testWidgets('Wizard happy path identity → photo → location+role → home', (tester) async {
    final repo = _MockRepo();
    final picker = _MockPicker();
    var current = _user();

    when(() => repo.getMe()).thenAnswer((_) async => current);
    when(() => repo.updateProfile(any())).thenAnswer((invocation) async {
      final patch = invocation.positionalArguments.first as Map<String, dynamic>;
      current = _user(
        firstName: patch['firstName'] ?? current.firstName,
        lastName: patch['lastName'] ?? current.lastName,
        photoUrl: patch['photoUrl'] ?? current.photoUrl,
        city: patch['city'] ?? current.city,
        role: patch['role'] ?? current.role,
      );
      return current;
    });
    when(() => picker.pickAndUpload(source: any(named: 'source')))
        .thenAnswer((_) async => 'https://cdn.example/me.jpg');

    await tester.pumpWidget(ProviderScope(
      overrides: [
        usersRepositoryProvider.overrideWithValue(repo),
        profilePhotoPickerProvider.overrideWithValue(picker),
        authControllerProvider.overrideWith((ref) {
          return AuthController.fromTest()
            ..setAuthenticated(userId: 'u1', firstName: null, kycStatus: 'pending', profileComplete: false);
        }),
      ],
      child: const CarpoolApp(),
    ));
    await tester.pumpAndSettle();

    // Step 1
    expect(find.text("Comment t'appelles-tu ?"), findsOneWidget);
    await tester.enterText(find.byKey(const Key('first-name-field')), 'Wilfried');
    await tester.enterText(find.byKey(const Key('last-name-field')), 'Houedanou');
    await tester.tap(find.text('Continuer'));
    await tester.pumpAndSettle();

    // Step 2
    expect(find.text('Ajoute ta photo'), findsOneWidget);
    await tester.tap(find.byKey(const Key('avatar-placeholder')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('source-gallery')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Continuer'));
    await tester.pumpAndSettle();

    // Step 3
    expect(find.text('Où es-tu et que cherches-tu ?'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('city-text-field')), 'Dakar');
    await tester.tap(find.byKey(const Key('role-card-guest')));
    await tester.pump();
    await tester.tap(find.text('Terminer'));
    await tester.pumpAndSettle();

    // After all steps: SKIP_KYC or kyc=approved would land on Home. Without those, on KycIntro.
    // Either is acceptable for this happy path — assert we left the wizard.
    expect(find.text('Où es-tu et que cherches-tu ?'), findsNothing);
  });
}
```

- [ ] **Step 3: Run the integration test**

Run: `cd apps/mobile && flutter test integration_test/profile_wizard_test.dart`
Expected: PASS. If it fails because of GoRouter redirect timing, add an extra `await tester.pumpAndSettle()` after each `tap` for `Continuer`/`Terminer`.

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/integration_test/profile_wizard_test.dart
git commit -m "test(mobile): integration test for the wizard happy path

Covers identity → photo → location+role → exits wizard. Image picker
and CityPicker GPS are mocked; Google Places is bypassed by an empty
API key so the field falls back to a plain TextField."
```

---

## Self-Review

### Spec coverage

- §3 Décisions de design — all 12 covered:
  - Wizard 3 étapes → Tasks 8, 12, 14, 17
  - Identity / Photo / City+Role split → Tasks 12, 14, 17
  - Caméra + galerie + crop carré → Task 13
  - GPS + Google Places → Task 16
  - Role cards → Tasks 15, 17
  - Back autorisé → AppBar `BackButton` in Tasks 14 & 17 (Task 12 has no back — first step, expected per spec §5.1)
  - Pas de skip → no skip buttons added
  - Hydratation `GET /users/me` → Task 7 currentUserProvider + Task 12 `_hydrated` flag
  - PATCH par étape → each screen task does its delta PATCH
  - Locale par défaut FR → no UI added (correct, per spec hors-scope §10)
- §4 Architecture — covered Tasks 5–10
- §5 UX détaillée — covered Tasks 11–17
- §6 State machine de reprise — covered Tasks 5 (resolveProfileStep) + 8 (guard)
- §7 Dépendances — covered Task 9
- §8 Stratégie de test — TDD throughout, plus integration test in Task 19

### Placeholder scan

- No "TBD", "TODO", "fill in details" in any step.
- One conditional adjustment note in Task 16 ("If `google_places_flutter` API differs from this snippet, adjust") — kept because the package's widget signature has changed across versions and an exact snippet would lock to a version that may already be deprecated. The plan provides the working pattern; minor signature adaptation is appropriate developer judgment, not a placeholder.

### Type consistency

- `UsersRepository.updateProfile(Map<String, dynamic>)` defined in Task 6, called identically in Tasks 12, 14, 17.
- `UsersRepository.signPhotoUpload(String publicId)` defined in Task 6, called in Task 13.
- `CloudinarySignature` shape (cloudName/apiKey/folder/publicId/timestamp/signature) defined in Task 6, consumed in Task 13.
- `ProfilePhotoPicker.pickAndUpload({ImageSource source})` defined in Task 13, called in Tasks 14 and 19.
- `currentUserProvider` defined in Task 7, watched in Tasks 8, 12, 14, 17.
- `resolveProfileStep` signature `(UserMe) → ProfileStep` consistent in Tasks 5 and 8.
- Route names (`onboardingProfileIdentity`, etc.) consistent between Tasks 8 (define) and never re-defined elsewhere.

No inconsistencies found.

---

## Execution Handoff

**Plan complete and saved to** [`docs/superpowers/plans/2026-05-25-sprint-01-5-onboarding-profile-plan.md`](2026-05-25-sprint-01-5-onboarding-profile-plan.md). **Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration. Best for a 19-task plan where each task is self-contained.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints. Heavier on context but you see every diff live.

Which approach?
