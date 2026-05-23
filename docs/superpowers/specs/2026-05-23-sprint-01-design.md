# Sprint 1 — Auth + KYC + Notifications Design Spec

> Date de rédaction : 2026-05-23
> Sprint cible : Sprint 1 (14 jours, maximaliste)
> Objectif : premier sprint mobile + backend de carPool — l'app Flutter, le backend NestJS, l'admin Next.js et le système de notifications multi-canal sont mis en service en parallèle.

---

## 1. Contexte et objectif

Sprint 0 a livré la landing pre-launch (Next.js + Postgres + Twilio) avec waitlist fonctionnelle. Aucune app mobile, aucun backend applicatif, pas d'authentification utilisateur.

Sprint 1 démarre la production réelle de la plateforme : **inscription via OTP SMS**, **profil utilisateur**, **KYC manuel** (permis pour locataires, CNI pour propriétaires) validé par un agent interne, et un **système de notifications multi-canal** (FCM push + WhatsApp + SMS) capable de router selon le type d'événement.

Le sprint introduit trois nouveaux apps dans le monorepo : `apps/api` (NestJS), `apps/admin` (Next.js admin pour validation KYC), `apps/mobile` (Flutter Android + iOS). Plus un nouveau package partagé `packages/db` qui extrait le schéma Drizzle d'apps/web pour le réutiliser dans api et admin.

**Cible utilisateurs Sprint 1** : permettre à un visiteur d'aller jusqu'à un compte vérifié (« KYC approved ») d'où il pourra ensuite louer/proposer un véhicule (Sprint 2-3). Pas de flow de réservation, pas de listing — c'est l'**onboarding pipeline complet**.

**Pas dans Sprint 1** (reporté Sprint 2+) :
- Listing de véhicules (Sprint 2)
- Recherche / fiche véhicule (Sprint 3)
- Réservation / paiement KKiaPay (Sprint 4)
- Migration WhatsApp Twilio → Meta Cloud API (Sprint 2)
- KYC automatisé Smile Identity (Sprint 7)
- Dashboard host / PME (Sprint 5 / 8)

---

## 2. Décisions cadrantes

| # | Décision | Alternative écartée |
|---|---|---|
| 1 | **Sprint maximaliste, 14 jours** (vs 7 jours du plan original) | Sprint 1a (foundations) + 1b (features) · MVP-only |
| 2 | **WhatsApp via Twilio sandbox** maintenu, migration Meta en Sprint 2 | Bascule Meta direct immédiate |
| 3 | **DB NestJS = Drizzle partagé** via `packages/db` (extrait d'apps/web) | TypeORM séparé · raw pg sans ORM |
| 4 | **FCM push inclus** dès Sprint 1, Android + iOS | Report Sprint 2 · Android-only |
| 5 | **Admin KYC = app Next.js séparée** `apps/admin` | Route admin dans apps/web · CLI · email-based |
| 6 | **iOS dès Sprint 1** + Android | Android-only · iOS Sprint 3 |
| 7 | **Auth = phone OTP SMS** uniquement (Twilio), pas d'OAuth | Google/Apple Sign In · email/password |
| 8 | **JWT** access 15min + refresh 30j, stockage refresh dans Postgres (revoke possible) | Session cookies · JWT stateless sans revoke |
| 9 | **Cloudinary signed direct upload** depuis Flutter (NestJS signe seulement) | Proxy via NestJS |
| 10 | **Schéma DB unique** (1 Postgres pour waitlist + users + KYC + admin) | DB séparée par app |
| 11 | **Firebase project déjà provisionné** (`carpool-1da16`) — google-services.json + plist + Admin SDK JSON déjà fournis | Création Firebase from scratch dans le sprint |
| 12 | **Notifications routing avec fallback chain** (FCM → WhatsApp → SMS pour critiques, SMS-only pour OTP) | Canal unique par event |

---

## 3. Architecture monorepo étendue

```
carPool/
├── apps/
│   ├── web/                            EXISTANT — landing publique
│   ├── admin/                          NOUVEAU — Next.js admin KYC
│   ├── api/                            NOUVEAU — NestJS backend
│   └── mobile/                         NOUVEAU — Flutter app (Android + iOS)
├── packages/
│   ├── design-tokens/                  EXISTANT
│   └── db/                             NOUVEAU — Drizzle schema + client (extrait d'apps/web)
├── infra/
│   ├── docker-compose.yml              MODIFIÉ — ajoute services api + admin
│   ├── docker-compose.dev.yml          MODIFIÉ — idem
│   ├── nginx/sites/
│   │   ├── carpool.conf                EXISTANT (carpool.app → apps/web)
│   │   ├── api.conf                    NOUVEAU (api.carpool.app → apps/api)
│   │   └── admin.conf                  NOUVEAU (admin.carpool.app → apps/admin, IP allowlist)
│   ├── postgres/bootstrap.sql          INCHANGÉ
│   └── secrets/                        NOUVEAU — fichiers secrets locaux (gitignored)
│       └── firebase-admin-sdk.json     symlink ou copie de carpool-1da16-firebase-adminsdk-fbsvc-*.json
├── .github/workflows/
│   ├── ci.yml                          MODIFIÉ — couvre web + admin + api + mobile (3 jobs lint/test/build par app + 1 job Flutter)
│   └── deploy.yml                      MODIFIÉ — build 3 images Docker + push GHCR + SSH deploy
└── ...
```

**Domaines en production (DNS A records vers VPS Hetzner)** :
- `carpool.app` → apps/web (existant)
- `api.carpool.app` → apps/api (Nginx → port interne 4000)
- `admin.carpool.app` → apps/admin (Nginx → port interne 3001, IP allowlist équipe carPool)

**Mobile Flutter** déployée séparément : APK signé pour Google Play Internal Testing (Android), TestFlight pour iOS. Pas dans docker-compose.

---

## 4. Package partagé `packages/db`

Extraction du schéma Drizzle existant pour réutilisation cross-app.

```
packages/db/
├── src/
│   ├── client.ts                       Pool + drizzle({}) — réplique de lib/db.ts
│   ├── schema/
│   │   ├── waitlist.ts                 EXISTANT (déplacé depuis apps/web/lib/schema.ts)
│   │   ├── users.ts                    NEW
│   │   ├── kyc.ts                      NEW
│   │   ├── otp.ts                      NEW
│   │   ├── notifications.ts            NEW (extends existant notif_log + ajoute device_tokens)
│   │   ├── admin.ts                    NEW (admin_users + kyc_audit_log)
│   │   └── index.ts                    re-exports
│   ├── migrations/                     drizzle-kit migrations (déplacées + nouvelles)
│   │   ├── 0000_init.sql                EXISTANT
│   │   └── 0001_sprint1.sql             NEW
│   └── index.ts                        export { db, pool, schema, types }
├── drizzle.config.ts                   pointe vers le schéma local
├── package.json                        name: "@carpool/db"
└── tsconfig.json
```

**Impact sur apps/web** : path `@/lib/db` change pour `@carpool/db`. Mise à jour des imports dans :
- `apps/web/app/actions/waitlist.ts`
- `apps/web/app/api/counter/route.ts`
- `apps/web/app/api/counter/stream/route.ts`
- `apps/web/lib/db.ts` → SUPPRIMÉ (devient re-export depuis @carpool/db pour compat ou supprimé carrément)
- `apps/web/lib/schema.ts` → SUPPRIMÉ
- `apps/web/lib/migrations/` → DÉPLACÉ vers packages/db/src/migrations/

Les 70 tests web existants doivent rester verts après cette migration.

---

## 5. Schéma DB étendu (packages/db/src/schema/)

### 5.1 `users.ts`

```typescript
import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id:          uuid('id').primaryKey().defaultRandom(),
  phone:       text('phone').notNull().unique(),     // E.164
  firstName:   text('first_name'),
  lastName:    text('last_name'),
  photoUrl:    text('photo_url'),                    // Cloudinary
  city:        text('city'),
  role:        text('role').notNull().default('guest'),       // host | guest | both
  kycStatus:   text('kyc_status').notNull().default('pending'), // pending | submitted | approved | rejected
  locale:      text('locale').notNull().default('fr'),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type UserInsert = typeof users.$inferInsert;
```

### 5.2 `kyc.ts`

```typescript
export const kycSubmissions = pgTable('kyc_submissions', {
  id:           uuid('id').primaryKey().defaultRandom(),
  userId:       uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  docType:      text('doc_type').notNull(),         // permis | cni | passport
  docFrontUrl:  text('doc_front_url').notNull(),
  docBackUrl:   text('doc_back_url'),               // null pour passport
  selfieUrl:    text('selfie_url').notNull(),
  status:       text('status').notNull().default('pending'),  // pending | approved | rejected
  rejectReason: text('reject_reason'),
  agentId:      uuid('agent_id'),                   // FK admin_users.id (validé serveur, pas en SQL pour éviter cycle d'import)
  reviewedAt:   timestamp('reviewed_at', { withTimezone: true }),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
```

### 5.3 `otp.ts`

```typescript
export const otpCodes = pgTable('otp_codes', {
  id:         uuid('id').primaryKey().defaultRandom(),
  phone:      text('phone').notNull(),
  codeHash:   text('code_hash').notNull(),          // bcrypt hash du code 6-digit
  attempts:   integer('attempts').notNull().default(0),
  expiresAt:  timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  createdAt:  timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const refreshTokens = pgTable('refresh_tokens', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  tokenHash: text('token_hash').notNull().unique(),  // SHA256 du refresh token
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
```

### 5.4 `notifications.ts`

```typescript
export const deviceTokens = pgTable('device_tokens', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  fcmToken:  text('fcm_token').notNull().unique(),
  platform:  text('platform').notNull(),            // android | ios
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
});

// notif_log existe déjà (Sprint 0) — migration ajoute 3 colonnes :
// - user_id uuid NULL (références users.id)
// - event_type text NOT NULL DEFAULT 'waitlist_confirm' (pour les rows existantes Sprint 0)
// - attempt_n integer NOT NULL DEFAULT 1
```

### 5.5 `admin.ts`

```typescript
export const adminUsers = pgTable('admin_users', {
  id:           uuid('id').primaryKey().defaultRandom(),
  email:        text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName:     text('full_name').notNull(),
  role:         text('role').notNull().default('agent'),  // agent | superadmin
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const kycAuditLog = pgTable('kyc_audit_log', {
  id:        uuid('id').primaryKey().defaultRandom(),
  kycId:     uuid('kyc_id').references(() => kycSubmissions.id, { onDelete: 'cascade' }).notNull(),
  adminId:   uuid('admin_id').references(() => adminUsers.id).notNull(),
  action:    text('action').notNull(),               // viewed | approved | rejected
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
```

### 5.6 Migration 0001_sprint1.sql

Drizzle Kit génère la migration combinée des 6 tables ci-dessus + l'altération de `notif_log`. Le trigger `pg_notify` du Sprint 0 reste actif (rien à toucher).

---

## 6. Backend NestJS (apps/api)

### 6.1 Structure

```
apps/api/
├── src/
│   ├── main.ts                          bootstrap NestJS
│   ├── app.module.ts
│   ├── config/
│   │   ├── env.schema.ts                zod validation des env vars
│   │   └── config.module.ts
│   ├── auth/
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts           POST /auth/otp/request, /auth/otp/verify, /auth/refresh, /auth/logout
│   │   ├── auth.service.ts              orchestration OTP + JWT
│   │   ├── otp.service.ts               génération + hash bcrypt + rate limit
│   │   ├── jwt.strategy.ts              passport JWT
│   │   └── dto/                         class-validator DTOs
│   ├── users/
│   │   ├── users.module.ts
│   │   ├── users.controller.ts          GET /users/me, PATCH /users/me, POST /users/me/device-token
│   │   ├── users.service.ts
│   │   └── dto/
│   ├── kyc/
│   │   ├── kyc.module.ts
│   │   ├── kyc.controller.ts            POST /kyc/upload-signature, POST /kyc/submit, GET /kyc/me
│   │   ├── kyc.admin.controller.ts      GET /admin/kyc, GET /admin/kyc/:id, PATCH /admin/kyc/:id/approve, /reject
│   │   ├── kyc.service.ts
│   │   ├── cloudinary.service.ts        signature génération (HMAC-SHA1)
│   │   └── dto/
│   ├── notifications/
│   │   ├── notifications.module.ts
│   │   ├── notifications.service.ts     router multi-canal avec fallback chain
│   │   ├── fcm.service.ts               firebase-admin SDK
│   │   ├── whatsapp.service.ts          réutilise pattern Twilio
│   │   ├── sms.service.ts               Twilio SMS
│   │   └── templates/                   FR/EN bodies
│   ├── common/
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts
│   │   │   ├── admin-auth.guard.ts      header X-Admin-Service-Token check
│   │   │   └── throttler.guard.ts
│   │   ├── filters/exception.filter.ts
│   │   ├── interceptors/logging.interceptor.ts
│   │   └── pipes/zod-validation.pipe.ts
│   └── health/
│       └── health.controller.ts         GET /health (DB + Twilio + Firebase ping)
├── test/
│   ├── auth.e2e-spec.ts                 supertest
│   ├── kyc.e2e-spec.ts
│   └── unit specs *.spec.ts à côté des services
├── Dockerfile                            multi-stage Node 22 + pnpm
├── nest-cli.json
├── tsconfig.json
├── package.json
└── .env.example
```

### 6.2 Auth flow OTP

1. **POST /auth/otp/request `{ phone }`** :
   - Normalise phone (E.164) via libphonenumber-js (déjà existant apps/web/lib/phone.ts → à porter dans packages/utils ou inliner)
   - Vérifie rate limit : max 3 OTP/IP/heure ET max 5 OTP/phone/jour (via @nestjs/throttler ou check manuel sur otp_codes)
   - Génère code 6 chiffres aléatoire, hash bcrypt cost 10
   - Insert `otp_codes` avec `expires_at = now() + 5 min`, `attempts = 0`
   - Appelle Twilio `sms.send(phone, "Votre code carPool : XXXXXX")`
   - Return `{ ok: true, expiresIn: 300 }`

2. **POST /auth/otp/verify `{ phone, code }`** :
   - Récupère le dernier `otp_codes` non-consumed non-expired pour le phone
   - Si attempts >= 5 ou consumed ou expired → 401 `{ error: 'invalid_or_expired' }`
   - Incremente attempts. Compare bcrypt(code, codeHash). Si mismatch → 401.
   - Marque `consumedAt = now()`
   - Cherche ou crée user (`users` upsert par phone)
   - Génère access token (JWT signed HS256, 15min, payload `{ sub: userId, role: 'user' }`)
   - Génère refresh token (32 bytes random base64url, hash SHA256 stocké dans `refresh_tokens`, expires 30j)
   - Return `{ accessToken, refreshToken, user, isNewUser }`

3. **POST /auth/refresh `{ refreshToken }`** :
   - Hash SHA256 du token reçu, cherche dans `refresh_tokens` non-revoked non-expired
   - Si trouvé : revoke l'ancien (`revokedAt = now()`), génère nouveau access + nouveau refresh (rotation)
   - Si pas trouvé : 401 + revoke TOUS les refresh tokens de l'user (token theft detection)

4. **POST /auth/logout** : revoke tous les refresh tokens de l'user courant.

### 6.3 Profile endpoints

- **GET /users/me** : retourne `{ id, phone, firstName, lastName, photoUrl, city, role, kycStatus, locale }`
- **PATCH /users/me `{ firstName?, lastName?, city?, locale?, role? }`** : update champs autorisés (pas phone, pas kycStatus)
- **POST /users/me/device-token `{ fcmToken, platform }`** : upsert dans `device_tokens` (sur conflit fcmToken, update userId + lastSeenAt)

### 6.4 KYC endpoints (côté user)

1. **POST /kyc/upload-signature `{ folder, publicId, resourceType }`** :
   - Construit la signature Cloudinary (HMAC-SHA1) avec `api_secret`
   - Folder forcé en `kyc/<userId>/` (préfixe non-spoofable)
   - Return `{ signature, timestamp, cloudName, apiKey, folder, publicId }`

2. **POST /kyc/submit `{ docType, docFrontUrl, docBackUrl?, selfieUrl }`** :
   - Vérifie que les URLs sont bien sous le folder `kyc/<userId>/`
   - Vérifie qu'il n'y a pas déjà une soumission `pending` pour cet user
   - Insert `kyc_submissions` (status='pending')
   - Update `users.kyc_status = 'submitted'`
   - Trigger notification interne : envoi WhatsApp à l'agent on-call (env var `KYC_AGENT_WHATSAPP_NUMBERS` liste de numéros, message templated « Nouvelle soumission KYC #<id> par <firstName> <city> »)
   - Return `{ kycId, status }`

3. **GET /kyc/me** : retourne le dernier `kyc_submissions` de l'user (status + reject_reason si rejected)

### 6.5 KYC admin endpoints

Protégés par `AdminAuthGuard` (header `X-Admin-Service-Token` partagé + JWT admin issued par admin app).

- **GET /admin/kyc?status=pending&page=1** : liste paginée 25/page, ordre `created_at DESC`
- **GET /admin/kyc/:id** : détail + URLs photos signées Cloudinary (expires 30 min) + données user (phone caché : `+229 95 ** ** 67`)
- **PATCH /admin/kyc/:id/approve** :
  - Update `kyc_submissions.status = 'approved'`, `reviewedAt = now()`, `agentId = req.adminUser.id`
  - Update `users.kyc_status = 'approved'`
  - Insert `kyc_audit_log` (action='approved')
  - Dispatch notification user (event `kyc_approved`)
- **PATCH /admin/kyc/:id/reject `{ reason }`** : symétrique avec `reject_reason` + event `kyc_rejected`

### 6.6 Rate limiting global

`@nestjs/throttler` ConfigModule :
- `/auth/otp/request` : 3/heure/IP, 5/jour/phone (clé combinée)
- `/auth/otp/verify` : 10/heure/IP (anti-brute force)
- `/kyc/submit` : 5/heure/user (anti-spam)
- Tout autre endpoint authentifié : 60/min/user

---

## 7. Flutter app (apps/mobile)

### 7.1 Structure

```
apps/mobile/
├── lib/
│   ├── main.dart                        bootstrap Riverpod + Firebase + Hive
│   ├── app.dart                         MaterialApp.router + GoRouter
│   ├── core/
│   │   ├── theme/
│   │   │   ├── colors.dart              port des design tokens (MIRROR: packages/design-tokens/src/colors.ts)
│   │   │   ├── typography.dart          fontFamily, fontSize, fontWeight
│   │   │   └── theme.dart               ThemeData factory
│   │   ├── router/
│   │   │   ├── app_router.dart          GoRouter avec guards (auth, kyc)
│   │   │   └── routes.dart              constants des routes
│   │   ├── network/
│   │   │   ├── dio_client.dart          Dio + JWT interceptor + retry + error mapping
│   │   │   ├── api_endpoints.dart
│   │   │   └── api_exceptions.dart
│   │   ├── storage/
│   │   │   ├── secure_storage.dart      flutter_secure_storage wrapper (JWT)
│   │   │   └── hive_setup.dart          Hive boxes (kyc_draft, settings)
│   │   └── utils/
│   │       └── phone.dart               normalisation E.164
│   ├── features/
│   │   ├── auth/
│   │   │   ├── data/
│   │   │   │   ├── auth_repository.dart
│   │   │   │   └── auth_dto.dart
│   │   │   ├── domain/
│   │   │   │   └── auth_state.dart      sealed class
│   │   │   ├── application/
│   │   │   │   └── auth_controller.dart  StateNotifier
│   │   │   └── presentation/
│   │   │       ├── phone_input_screen.dart
│   │   │       ├── otp_input_screen.dart
│   │   │       └── widgets/
│   │   ├── profile/
│   │   │   ├── data/ application/ presentation/
│   │   │   │   └── profile_edit_screen.dart
│   │   ├── kyc/
│   │   │   ├── data/
│   │   │   │   ├── kyc_repository.dart
│   │   │   │   └── cloudinary_uploader.dart
│   │   │   ├── domain/
│   │   │   │   ├── kyc_state.dart
│   │   │   │   └── kyc_draft.dart       Hive model
│   │   │   ├── application/
│   │   │   │   └── kyc_controller.dart
│   │   │   └── presentation/
│   │   │       ├── kyc_intro_screen.dart
│   │   │       ├── kyc_doc_capture_screen.dart
│   │   │       ├── kyc_selfie_capture_screen.dart
│   │   │       ├── kyc_review_screen.dart
│   │   │       └── kyc_pending_screen.dart
│   │   ├── home/
│   │   │   └── presentation/
│   │   │       └── home_screen.dart     placeholder Sprint 1
│   │   └── notifications/
│   │       ├── data/
│   │       │   └── fcm_repository.dart
│   │       └── application/
│   │           └── fcm_controller.dart
│   └── shared/
│       └── widgets/                      CpButton, CpChip, CpScaffold, CpField
├── android/
│   ├── app/
│   │   ├── google-services.json         (déplacé depuis racine)
│   │   └── build.gradle.kts             applique plugin Google Services + Firebase
│   └── build.gradle.kts                 classpath Google Services
├── ios/
│   └── Runner/
│       ├── GoogleService-Info.plist     (déplacé depuis racine)
│       ├── Info.plist                   permissions caméra + notifications
│       └── AppDelegate.swift            FirebaseApp.configure()
├── test/
│   ├── widget/                           widget tests
│   ├── providers/                        Riverpod state tests
│   └── helpers/
├── integration_test/
│   └── auth_flow_test.dart               full E2E avec mock backend
├── pubspec.yaml
└── analysis_options.yaml                 strict lints
```

### 7.2 Stack pinned versions

```yaml
flutter: ">=3.27.0"
dart: ">=3.6.0"
dependencies:
  flutter_riverpod: ^2.6.1
  go_router: ^14.6.2
  dio: ^5.7.0
  flutter_secure_storage: ^9.2.2
  hive: ^2.2.3
  hive_flutter: ^1.1.0
  firebase_core: ^3.6.0
  firebase_messaging: ^15.1.3
  camera: ^0.11.0+2
  image_picker: ^1.1.2
  libphonenumber_plugin: ^0.3.4
  intl: ^0.19.0
dev_dependencies:
  flutter_test:
    sdk: flutter
  integration_test:
    sdk: flutter
  mocktail: ^1.0.4
  riverpod_generator: ^2.6.3
```

### 7.3 Routes + guards

```
/                    splash (lecture token secure_storage) → redirect
/auth/phone          PhoneInputScreen
/auth/otp            OtpInputScreen
/onboarding/profile  ProfileEditScreen (prénom + nom + photo facultative)
/onboarding/kyc      KycIntroScreen (choix permis | cni | passport)
/onboarding/kyc/doc-front     caméra overlay rectangle doc
/onboarding/kyc/doc-back      (skip si passport)
/onboarding/kyc/selfie        caméra selfie avec oval guide
/onboarding/kyc/review        prévisualisation des 3 photos + bouton Submit
/onboarding/kyc/pending       en attente de validation
/home                placeholder « Bienvenue {firstName}, votre KYC est approuvé »
```

**Guards (dans `app_router.dart`)** :
- Routes `/auth/*` : accessibles uniquement si pas authentifié (sinon redirect `/`)
- Routes `/onboarding/profile` : auth requise, profil incomplet
- Routes `/onboarding/kyc/*` : auth + profil complet + kycStatus !== 'approved'
- Route `/home` : auth + kycStatus === 'approved'

### 7.4 État critique — Hive draft KYC

Si l'user capture les photos KYC mais ferme l'app avant submit, on persiste les chemins locaux des photos dans une box Hive `kyc_draft`. Au prochain lancement, propose « Reprendre votre soumission KYC » (deeplink vers `/onboarding/kyc/review`). Évite la frustration de tout recapturer.

### 7.5 Caméra overlay

Le composant `KycDocCaptureScreen` utilise le package `camera` pour afficher le flux temps réel, avec un overlay SVG (rectangle blanc + coins) qui guide le cadrage. Bouton capture en bas. Une fois capturé, prévisualisation avec « Recapturer » / « Valider ».

Permissions requises (déclarées dans `Info.plist` iOS et `AndroidManifest.xml`) :
- `NSCameraUsageDescription` / `android.permission.CAMERA`
- `NSPhotoLibraryUsageDescription` (fallback image_picker si la caméra plante)

---

## 8. Admin app (apps/admin)

### 8.1 Structure

```
apps/admin/
├── app/
│   ├── layout.tsx                       AdminGuard wrapper (Auth.js session check)
│   ├── page.tsx                         redirect → /kyc
│   ├── login/
│   │   └── page.tsx                     formulaire login (email + password)
│   ├── kyc/
│   │   ├── page.tsx                     liste pending
│   │   ├── [id]/
│   │   │   └── page.tsx                 détail + actions
│   │   └── components/
│   │       ├── KycTable.tsx
│   │       ├── KycDetailView.tsx
│   │       └── RejectReasonModal.tsx
│   ├── api/
│   │   ├── auth/[...nextauth]/route.ts  Auth.js handler
│   │   └── kyc/                         proxy routes vers apps/api avec service token
│   └── globals.css
├── lib/
│   ├── admin-api.ts                     fetch wrapper avec X-Admin-Service-Token
│   ├── auth.ts                          Auth.js config (credentials provider)
│   └── seed-admin.ts                    script CLI pour créer le premier admin
├── middleware.ts                        bloque /kyc/* si pas auth
├── next.config.ts                       output: 'standalone'
├── tailwind.config.ts                   consomme @carpool/design-tokens
└── package.json
```

### 8.2 Auth admin

- **Auth.js v5 (next-auth@5)** avec credentials provider
- Comparaison bcrypt sur `admin_users.passwordHash`
- Session JWT (cookie httpOnly + sameSite=strict + secure)
- TTL session : 8h (refresh sur activité)
- Seed initial : script `pnpm --filter @carpool/admin seed:admin` qui crée 1 superadmin avec env vars `SEED_ADMIN_EMAIL` + `SEED_ADMIN_PASSWORD`

### 8.3 Flux validation

1. Agent ouvre `admin.carpool.app` → redirect `/login`
2. Saisie email + password → POST /api/auth → session cookie
3. Redirect `/kyc` : table des soumissions `pending` (par défaut). Colonnes : ID court, user (firstName + city), docType, créée le, actions
4. Clic sur une ligne → `/kyc/[id]` : layout 2 colonnes
   - Gauche : 3 photos (doc-front, doc-back si présent, selfie) servies via URLs signées Cloudinary, cliquables pour zoom plein écran
   - Droite : infos user (phone partiellement masqué), docType, créée le, boutons « Approuver » (vert) et « Rejeter » (rouge)
5. Approve → POST `/api/kyc/:id/approve` (Next.js route) → proxy vers `PATCH api.carpool.app/admin/kyc/:id/approve` avec service token + JWT admin → backend met à jour DB + dispatch notif user → 200 → page redirige vers liste avec toast succès
6. Reject → ouvre `RejectReasonModal` (textarea + presets fréquents : « Photo floue », « Document expiré », « Numéro illisible »), même flow

### 8.4 IP allowlist

Nginx `admin.conf` :

```nginx
server {
  listen 443 ssl http2;
  server_name admin.carpool.app;

  # IP allowlist équipe carPool
  allow 41.x.x.x;      # bureau Cotonou
  allow 197.x.x.x;     # backup VPN
  deny all;

  location / { proxy_pass http://admin:3001; }
}
```

L'IP allowlist est en complément de l'auth Auth.js — deux couches.

---

## 9. Notifications + Cloudinary

### 9.1 Routing notifications

```typescript
type NotifEvent =
  | { type: 'otp', phone: string, code: string, locale: 'fr'|'en' }
  | { type: 'kyc_submitted_agent', kycId: string, userSummary: string }
  | { type: 'kyc_approved', userId: string }
  | { type: 'kyc_rejected', userId: string, reason: string }
  | { type: 'kyc_pending_reminder_24h', userId: string }
  | { type: 'welcome', userId: string };
```

**Tableau de routing** :

| Type | Canal 1 | Canal 2 (fallback) | Canal 3 (fallback) |
|---|---|---|---|
| OTP | SMS Twilio | — | — |
| KYC submitted (→ agent) | WhatsApp Twilio | — | — |
| KYC approved | FCM push | WhatsApp | SMS |
| KYC rejected | FCM push | WhatsApp | SMS |
| Reminder 24h | WhatsApp | — | — |
| Welcome (post-KYC) | WhatsApp | SMS | — |

Fallback automatique si le canal primaire renvoie une erreur. Loggé dans `notif_log` avec `event_type`, `channel`, `status`, `error`, `attempt_n`.

### 9.2 FCM côté NestJS

- Initialisation au boot via `firebase-admin` SDK avec `FIREBASE_ADMIN_SDK_JSON` env var (string JSON inline OU chemin fichier)
- `FcmService.sendToUser(userId, payload)` : récupère tous les `device_tokens` de l'user, appelle `messaging().send()` pour chaque
- Gestion `UNREGISTERED` ou `NOT_FOUND` : supprime le token de `device_tokens` (le device a désinstallé l'app)
- Payload format :

```typescript
{
  token: <fcmToken>,
  notification: { title, body },          // pour affichage natif
  data: { type, kycId?, deeplink? },      // pour routing in-app
  android: { priority: 'high' },
  apns: { headers: { 'apns-priority': '10' } },
}
```

### 9.3 FCM côté Flutter

- Initialisation `Firebase.initializeApp()` au start (dans `main.dart`)
- Au login réussi → `FirebaseMessaging.instance.getToken()` → POST `/users/me/device-token`
- `onTokenRefresh` listener → re-POST
- `onMessage` (foreground) → affiche un snackbar via Riverpod state
- `onMessageOpenedApp` (background tap) → deeplink GoRouter via `data.deeplink`
- iOS : demander la permission notification (`FirebaseMessaging.instance.requestPermission()`)

### 9.4 Cloudinary signed upload

Pattern direct upload depuis Flutter (pas de proxy NestJS) :

1. Flutter capture photo → `/kyc/upload-signature` → `{ signature, timestamp, cloudName, apiKey, folder, publicId }`
2. Flutter POST multipart vers `https://api.cloudinary.com/v1_1/<cloudName>/image/upload` avec le fichier + ces params
3. Cloudinary retourne `{ secure_url, public_id, ... }`
4. Flutter accumule les 3 URLs (doc-front, doc-back, selfie), puis POST `/kyc/submit`

**Sécurité Cloudinary** :
- Upload preset `signed` (PAS unsigned)
- `api_secret` jamais exposé à Flutter
- Folder forcé `kyc/<userId>/` côté NestJS (pas modifiable par le client)
- URLs photos servies signées (expires 30 min) côté admin

### 9.5 Env vars complètes apps/api

```env
NODE_ENV=production
PORT=4000
DATABASE_URL=postgresql://carpool:CHANGEME@postgres:5432/carpool

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_TTL=900       # 15 min
JWT_REFRESH_TTL=2592000  # 30 j

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

FIREBASE_ADMIN_SDK_JSON=  # JSON string inline OU
FIREBASE_ADMIN_SDK_PATH=  # chemin fichier (un seul des deux)

TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_SMS_FROM=

KYC_AGENT_WHATSAPP_NUMBERS=+22995123456,+22996789012  # comma-separated, on-call agents

ADMIN_SERVICE_TOKEN=  # partagé avec apps/admin
```

---

## 10. Infrastructure (Docker Compose + Nginx + CI/CD)

### 10.1 `infra/docker-compose.yml` (additions)

```yaml
services:
  postgres: ... (existant)
  web: ... (existant)
  migrate: ... (existant, lit @carpool/db/migrations maintenant)

  api:
    image: ${API_IMAGE}
    restart: unless-stopped
    environment:
      <all the env vars from §9.5>
    depends_on:
      postgres: { condition: service_healthy }
    networks: [internal]
    healthcheck:
      test: ["CMD-SHELL", "wget -q -O- http://localhost:4000/health || exit 1"]
      interval: 15s

  admin:
    image: ${ADMIN_IMAGE}
    restart: unless-stopped
    environment:
      NEXTAUTH_URL: https://admin.carpool.app
      NEXTAUTH_SECRET: ${NEXTAUTH_SECRET}
      API_BASE_URL: http://api:4000
      ADMIN_SERVICE_TOKEN: ${ADMIN_SERVICE_TOKEN}
      DATABASE_URL: ${DATABASE_URL}  # pour Auth.js + admin_users lookup
    depends_on: [api]
    networks: [internal]

  nginx: ... (existant, ajoute admin.conf + api.conf)
  certbot: ... (existant, ajoute admin.carpool.app + api.carpool.app aux certs)
```

### 10.2 Nginx `api.conf`

```nginx
server {
  listen 443 ssl http2;
  server_name api.carpool.app;

  ssl_certificate     /etc/letsencrypt/live/api.carpool.app/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/api.carpool.app/privkey.pem;

  add_header Access-Control-Allow-Origin "https://carpool.app, https://admin.carpool.app" always;
  client_max_body_size 10m;  # KYC photos peuvent être 5-8 Mo

  location / {
    proxy_pass http://api:4000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

### 10.3 CI/CD

`.github/workflows/ci.yml` étendu en 4 jobs parallèles :
- `test-web` : pnpm install + lint + test + build apps/web
- `test-api` : pnpm install + lint + test + build apps/api (avec Postgres service container)
- `test-admin` : pnpm install + lint + test + build apps/admin
- `test-mobile` : setup-flutter@v2 + `flutter analyze` + `flutter test` (pas d'intégration tests en CI, trop lourd)

`.github/workflows/deploy.yml` étendu :
- Build 3 images Docker (web, api, admin), push GHCR
- SSH Hetzner : `docker compose pull web api admin migrate && docker compose run --rm migrate && docker compose up -d web api admin`
- Mobile : build APK release séparément, upload artifact GitHub (pas de push Play Store automatique en Sprint 1)

---

## 11. Tests

### 11.1 Backend NestJS (~40 tests)

**Unit** : OtpService (génération + hash + expiration), AuthService (JWT issue/verify + rotation), KycService (state transitions, folder enforcement), NotificationsService (routing + fallback chain), FcmService (mock firebase-admin), CloudinaryService (signature génération).

**Integration** : Drizzle migrations apply cleanly, otp_codes insert/consume cycle, refresh_tokens rotation.

**E2E (supertest)** :
- `POST /auth/otp/request → /auth/otp/verify → /auth/refresh → /auth/logout` (full auth cycle)
- `POST /kyc/upload-signature → /kyc/submit + admin approve → user.kyc_status = approved`
- `GET /health` returns 200

### 11.2 Flutter (~25 tests)

**Widget tests** : PhoneInputScreen (format validation), OtpInputScreen (6 digits + countdown timer), KycDocCaptureScreen (overlay visible, bouton capture), KycReviewScreen (boutons confirm/retake).

**Provider tests** : AuthController (Unauth → OtpSent → Authenticated transitions), KycController (idle → uploading → submitting → submitted).

**Integration (`integration_test/auth_flow_test.dart`)** : full flow auth — saisie phone → mock backend retourne ok → écran OTP → saisie code → mock backend retourne JWT → redirect `/onboarding/profile`.

### 11.3 Admin (~10 tests)

**Widget tests** (Vitest + RTL) : KycTable rendu, RejectReasonModal contrôles.

**Lib tests** : `admin-api.ts` ajoute le service token, gère 401.

### 11.4 Web (existants, 70 tests)

Doivent rester verts après migration `@/lib/db` → `@carpool/db`.

### 11.5 Total Sprint 1

**~145 tests projet (75 nouveaux + 70 existants)**.

### 11.6 Tests E2E inter-apps (Playwright)

**Optionnel Sprint 1** (reporté Sprint 2 si time-box serré) : un spec qui démarre admin + api + seed user via SQL, simule la validation KYC, vérifie l'API. Complexe à orchestrer en CI.

---

## 12. Risques + mitigation

| Risque | Mitigation |
|---|---|
| iOS bloque le sprint (pas de Mac dispo, Apple Dev Program pas payé) | Sprint démarre Android-only, iOS s'ajoute quand l'équipement est dispo. Pas de hard dependency. |
| FCM iOS impossible sur simulateur (push réel demande device réel) | Test foreground/data messages sur sim suffisant pour Sprint 1 ; vrai test push sur device en E2E manuel |
| Cloudinary quota free dépassé pendant les tests | Plan free = 25 credits/mois (≈25 GB bande passante). Surveiller via dashboard. Plan Plus si dépassement (~$89/mois) |
| Twilio SMS coût AOF élevé | ~$0.05/SMS au Bénin. Pour 50 inscrits × 3 OTP en moyenne = 7.5$. Acceptable. À surveiller en production. |
| Schéma DB migration casse apps/web existant | Migration 0001 doit être additive (pas de DROP / ALTER TABLE waitlist). Tests web doivent passer après migration. |
| Vol de token JWT | Refresh token rotation activée. Si réutilisation détectée (token déjà revoked tenté), revoke ALL refresh tokens de l'user. |
| Cloudinary upload preset misconfiguré (unsigned au lieu de signed) | Test manuel obligatoire au début du sprint avant écriture du flow user |
| Admin SDK Firebase leak (clés admin du projet) | Fichier déjà gitignored (`*-firebase-adminsdk-*.json`). Mounted en env var dans le container. |

---

## 13. Definition of Done Sprint 1

- [ ] `packages/db` extrait, `apps/web` migré, 70 tests web verts
- [ ] Migration `0001_sprint1.sql` appliquée sans casser le schéma Sprint 0
- [ ] `apps/api` NestJS run en local + container Docker, `/health` OK
- [ ] `apps/admin` Next.js run en local + container, login fonctionne, IP allowlist Nginx active
- [ ] `apps/mobile` Flutter build APK release (Android) + iOS sim build sans erreurs
- [ ] OTP SMS reçu sur device Android physique réel via Twilio sandbox (numéro Cotonou +229)
- [ ] KYC submission end-to-end : Flutter capture overlay → Cloudinary upload → NestJS persist → notification WhatsApp à l'agent
- [ ] Admin valide une KYC → user reçoit notification (FCM push + WhatsApp fallback)
- [ ] FCM push reçu sur device Android physique (et iOS sim au minimum, device si Apple Dev Program activé)
- [ ] Refresh token rotation testée : 2 refresh successifs OK, réutilisation d'un ancien refresh révoque tous les tokens
- [ ] 75 nouveaux tests verts en CI (40 api + 25 mobile + 10 admin)
- [ ] Aucune régression sur les 70 tests web existants
- [ ] `docker compose up -d` ramène toute la stack (postgres + web + api + admin + nginx + certbot + backup)
- [ ] Domaines DNS configurés : carpool.app (existant) + api.carpool.app + admin.carpool.app
- [ ] CI GitHub Actions build et push 3 images Docker (web + api + admin), déploie sur Hetzner via SSH
- [ ] Firebase Admin SDK JSON jamais committé (vérifier `git log --all -- '*firebase-adminsdk*'` retourne vide)
- [ ] Manuel : 1 inscription end-to-end testée par toi sur un Android physique réel à Cotonou

---

## 14. Skills à mettre à jour ou créer

Le Sprint 1 implémente plusieurs skills déjà documentées dans `.claude/skills/` mais non encore appliquées :

- `.claude/skills/flutter-dart.md` : référence d'implémentation pour les patterns Flutter (Riverpod, Hive, secure_storage, caméra). Le sprint l'applique tel quel ; pas de modification prévue.
- `.claude/skills/nestjs-backend.md` : référence pour la structure des modules NestJS. Idem, le sprint applique sans modifier.
- `.claude/skills/whatsapp-business-api.md` : reste sur Twilio sandbox (Sprint 0 section), pas de modif. La section Meta direct restera en attente du Sprint 2.
- `.claude/skills/kyc-verification-manuelle-aof.md` : référence opérationnelle pour les agents. Le spec admin app doit être ajouté en annexe à ce skill au moment de la livraison.

Pas de nouvelle skill à créer pour Sprint 1.

---

*Spec rédigé après brainstorming · 2026-05-23 · à valider avant transition vers `writing-plans` pour le plan d'implémentation détaillé.*
