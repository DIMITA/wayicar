# Sprint 2A — Vehicle Listing : Backend + Admin

> Date : 2026-05-25
> Sprint cible : Sprint 2A (sous-sprint backend + admin moderation, ~15-18 pts)
> Parent spec : [`2026-05-24-sprint-02-design.md`](2026-05-24-sprint-02-design.md) (Sprint 2 vue d'ensemble, 30-35 pts au total)
> Sprint 2B (à venir) : flow mobile wizard 6 steps + photos + calendar + integration

---

## 1. Contexte

Sprint 2 (vue d'ensemble dans le parent spec) couvre la création d'annonces véhicule. Il est trop gros pour un plan d'implémentation unique (30-35 pts). On le découpe en deux sous-sprints livrables indépendamment :

- **Sprint 2A** (ce spec) : Backend NestJS `VehiclesModule` + Admin Next.js `apps/admin/app/vehicles/` + extension NotificationsService. À la fin, l'API et l'admin sont fonctionnels — un host peut POST une annonce via curl/Postman, l'admin peut approuver/rejeter via UI. Aucune UI mobile.
- **Sprint 2B** (à venir) : Mobile Flutter wizard 6 steps avec camera overlay, table_calendar, Hive draft persistence, integration test E2E. Consomme l'API livrée en 2A.

Sprint 2A est valuable seul : il déverrouille la modération côté business pendant que le mobile est en dev, et permet à l'équipe Ops de préparer les workflows admin avant qu'il y ait du volume.

## 2. Décisions cadrantes (2A spécifique)

| # | Décision | Pourquoi |
|---|---|---|
| 1 | **`KycApprovedGuard` avec bypass auto si `NODE_ENV !== 'production'`** | Mirror du `SKIP_KYC=true` mobile. Aucune config dev requise. En prod : strict. |
| 2 | **`POST /vehicles` accepte `photos[]` dans le body** (transaction unique) | Évite le half-state si réseau coupe entre les 7 calls du spec original. Mobile fait 1 round-trip au submit, 6 photos sont insérées atomiquement. |
| 3 | **Photos uploadées au folder user-scope** `carpool/vehicle-photos/<hostUserId>/<publicId>` | Le vehicleId n'existe pas au moment où le mobile upload (photos en local Hive jusqu'au submit final, cf. Sprint 2B). Le folder ownership = user ownership. Le backend valide à `POST /vehicles` que chaque URL contient `vehicle-photos/<currentUserId>/`. |
| 4 | **Pas de `draft` status, pas de re-soumission post-rejet** | State machine simple `pending → approved \| rejected`. Si un host est rejeté, il devra créer une nouvelle annonce (delete + recreate, deferred à Sprint 5+). |
| 5 | **PATCH /vehicles/:id ne modifie pas les photos** | Photos = endpoints dédiés `POST /vehicles/:id/photos` + `DELETE`. Garde le PATCH simple (champs scalaires uniquement). |
| 6 | **Admin UI : pas de retake côté admin** | L'admin peut seulement approve/reject avec raison. Pas d'édition des données du véhicule (out of scope). |

---

## 3. Architecture

### 3.1 Additions au monorepo

```
carPool/
├── packages/db/src/
│   ├── schema/vehicles.ts                       NEW
│   ├── schema/index.ts                          MODIFIÉ (re-export)
│   └── migrations/0002_sprint2.sql              NEW (généré + appliqué)
│
├── apps/api/src/
│   ├── common/guards/
│   │   └── kyc-approved.guard.ts                NEW (réutilisable)
│   └── vehicles/                                NEW MODULE
│       ├── vehicles.module.ts
│       ├── vehicles.controller.ts               POST /vehicles + PATCH/:id + GET /users/me/vehicles + photo sub-routes
│       ├── vehicles.admin.controller.ts         /admin/vehicles list + detail + approve + reject
│       ├── vehicles.service.ts                  Transactional create-with-photos + state machine
│       ├── photos.service.ts                    Slot validation, folder enforcement, replace logic
│       ├── availability.service.ts              Block dates set replacement
│       ├── upload-signature.service.ts          POST /users/me/vehicle-photo/upload-signature
│       └── dto/
│           ├── create-vehicle.dto.ts            include photos: VehiclePhotoDto[6]
│           ├── update-vehicle.dto.ts            scalar fields only
│           ├── vehicle-photo.dto.ts             {slot, url, orderIdx}
│           ├── add-photo.dto.ts                 single-photo replace
│           ├── set-availability.dto.ts          {blocked: ISO8601[]}
│           ├── reject-vehicle.dto.ts            {reason: 1-500 chars}
│           └── sign-vehicle-photo-upload.dto.ts {publicId} with regex anti path-traversal
│
└── apps/admin/app/vehicles/                     NEW PAGES
    ├── page.tsx                                 liste pending paginée 25/page
    ├── [id]/
    │   ├── page.tsx                             détail + 6 photos gallery + approve/reject
    │   ├── actions.ts                           Server Actions approveVehicle + rejectVehicle
    │   └── components/
    │       ├── VehicleDetailView.tsx            client component
    │       └── RejectReasonModal.tsx            5 presets + champ libre
    └── components/
        └── VehicleTable.tsx                     réutilisable
```

### 3.2 Schéma DB (`packages/db/src/schema/vehicles.ts`)

Identique au spec parent §3.2 — recopie complète :

```typescript
import { pgTable, uuid, text, integer, boolean, numeric, jsonb, date, timestamp, check, unique, index } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';

export const vehicles = pgTable('vehicles', {
  id:                  uuid('id').primaryKey().defaultRandom(),
  hostUserId:          uuid('host_user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),

  // Basics
  make:                text('make').notNull(),
  model:               text('model').notNull(),
  year:                integer('year').notNull(),
  plateNumber:         text('plate_number').notNull().unique(),
  mileageKm:           integer('mileage_km').notNull(),

  // Specs
  fuelType:            text('fuel_type').notNull(),
  transmission:        text('transmission').notNull(),
  seats:               integer('seats').notNull(),
  acAvailable:         boolean('ac_available').notNull(),

  // Equipment + rules
  equipment:           jsonb('equipment').notNull().default(sql`'[]'::jsonb`),
  kmIncludedPerDay:    integer('km_included_per_day').notNull().default(200),
  extraKmPriceFcfa:    integer('extra_km_price_fcfa').notNull().default(0),
  smokingForbidden:    boolean('smoking_forbidden').notNull().default(true),
  petsForbidden:       boolean('pets_forbidden').notNull().default(false),

  // Pricing
  dailyPriceFcfa:      integer('daily_price_fcfa').notNull(),
  withDriverAvailable: boolean('with_driver_available').notNull().default(false),
  driverDailyPriceFcfa:integer('driver_daily_price_fcfa'),

  // Location + delivery
  pickupAddress:       text('pickup_address').notNull(),
  pickupLat:           numeric('pickup_lat', { precision: 9, scale: 6 }),
  pickupLng:           numeric('pickup_lng', { precision: 9, scale: 6 }),
  deliveryRadiusKm:    integer('delivery_radius_km').notNull().default(0),

  // State machine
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
  adminId:   uuid('admin_id').notNull(),  // FK applicative — admin_users dans schéma séparé
  action:    text('action').notNull(),
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  actionCheck: check('vehicle_audit_action_check', sql`${t.action} in ('viewed','approved','rejected')`),
}));

export type VehicleRow = typeof vehicles.$inferSelect;
export type VehicleInsert = typeof vehicles.$inferInsert;
export type VehiclePhotoRow = typeof vehiclePhotos.$inferSelect;
```

Volume estimé : un host bloque ~30 dates par véhicule par an → ~30 rows × N véhicules pour `vehicle_availability` — négligeable.

### 3.3 KycApprovedGuard (`apps/api/src/common/guards/kyc-approved.guard.ts`)

```typescript
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users } from '@carpool/db';

@Injectable()
export class KycApprovedGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (process.env.NODE_ENV !== 'production') return true; // dev bypass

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

Réutilisé par `VehiclesController` et toute autre route où "host vérifié uniquement" sera requis (Sprint 4+ resa, etc.).

### 3.4 VehiclesModule — endpoints

**User-facing** (sous `@UseGuards(AuthGuard('jwt'), KycApprovedGuard)`) :

| Méthode | Path | Body / Query | Notes |
|---|---|---|---|
| POST | `/users/me/vehicle-photo/upload-signature` | `{ publicId: string }` | Sig Cloudinary scope `carpool/vehicle-photos/<userId>/<publicId>`. `@Throttle({ short: { limit: 20, ttl: 3600000 } })`. Regex `^[a-zA-Z0-9_-]+$` sur publicId. |
| POST | `/vehicles` | `CreateVehicleDto` (full payload incl. `photos: VehiclePhotoDto[6]`) | Crée vehicle + 6 photos en transaction. Status `pending`. 409 si plate duplicate. `@Throttle({ short: { limit: 5, ttl: 3600000 } })`. |
| PATCH | `/vehicles/:id` | `UpdateVehicleDto` (scalar fields only) | Edit si `host_user_id === currentUser.id` AND `status === 'pending'`. Photos pas modifiables ici. |
| GET | `/users/me/vehicles` | — | Liste des vehicles du host, format `{ id, make, model, year, status, photosCount, createdAt }[]`. |
| POST | `/vehicles/:id/photos` | `AddPhotoDto` (`{slot, url, orderIdx}`) | Replace photo dans un slot (unique sur `(vehicle_id, slot)`). Pour retake post-création. Folder check obligatoire. |
| DELETE | `/vehicles/:id/photos/:photoId` | — | Suppression photo. Refusé si c'est la dernière photo restante sur un vehicle approved (laisserait un véhicule sans visuel). |
| GET | `/vehicles/:id/availability?from=YYYY-MM-DD&to=YYYY-MM-DD` | — | Liste les blocked dates dans la fenêtre. `from` et `to` requis, fenêtre max 365 jours. |
| PATCH | `/vehicles/:id/availability` | `SetAvailabilityDto` (`{ blocked: ISO8601[] }`) | Remplace tout l'ensemble. Idempotent. Dates `< today` rejetées en validation. |

**Admin** (sous `@UseGuards(AdminAuthGuard)`) :

| Méthode | Path | Body / Query | Notes |
|---|---|---|---|
| GET | `/admin/vehicles?status=pending&page=N&pageSize=25` | — | Paginated. Default `status=pending`, `page=1`, `pageSize=25`. |
| GET | `/admin/vehicles/:id` | — | Detail + photos[] + host info (firstName, lastName, phone, photoUrl). Log `viewed` dans `vehicle_audit_log`. |
| PATCH | `/admin/vehicles/:id/approve` | — | `status='approved'` + `agentId=req.admin.id` + `reviewedAt=now`. Audit `approved`. Notification host `vehicle_approved`. Refuse si status déjà `approved/rejected`. |
| PATCH | `/admin/vehicles/:id/reject` | `{ reason: string 1-500 }` | `status='rejected'` + `rejectReason` + `agentId` + `reviewedAt`. Audit `rejected`. Notification host `vehicle_rejected` avec reason. |

### 3.5 Validation rules détaillées

**`CreateVehicleDto`** (class-validator) :
- `make`: string, 1-60
- `model`: string, 1-60
- `year`: int, 1990 ≤ x ≤ currentYear + 1
- `plateNumber`: string, 1-20, trimmed (uniqueness DB-enforced)
- `mileageKm`: int, ≥ 0, ≤ 1_000_000
- `fuelType`: enum `essence|diesel|hybrid|electric`
- `transmission`: enum `manual|auto`
- `seats`: int, 2-9
- `acAvailable`: boolean
- `equipment`: array of strings, each in enum `gps|bluetooth|usb|baby_seat|roof_rack`
- `kmIncludedPerDay`: int, ≥ 0, ≤ 1000
- `extraKmPriceFcfa`: int, ≥ 0
- `smokingForbidden`: boolean
- `petsForbidden`: boolean
- `dailyPriceFcfa`: int, ≥ 1000 (≈ 1.50 €) — anti-zéro et anti-spam
- `withDriverAvailable`: boolean
- `driverDailyPriceFcfa`: int ≥ 0, **requis si `withDriverAvailable=true`**
- `pickupAddress`: string, 1-200
- `pickupLat`/`pickupLng`: optional decimal
- `deliveryRadiusKm`: int, 0-50
- `photos`: array, **exactly 6 elements**, each `{ slot, url, orderIdx }` :
  - `slot`: enum `front|rear|left|right|interior_front|interior_rear`
  - `url`: must contain `carpool/vehicle-photos/<currentUserId>/`
  - `orderIdx`: int, 0-5
- Validation finale : tous les 6 slots distincts présents, tous les 6 `orderIdx` distincts.

**`UpdateVehicleDto`** : `PartialType(CreateVehicleDto)` mais on **exclut** `photos`, `plateNumber`, `hostUserId`. PATCH refusé si `status !== 'pending'`.

**`SetAvailabilityDto`** :
- `blocked`: array of ISO date strings (YYYY-MM-DD), each ≥ today, max 365 dates.

**`RejectVehicleDto`** :
- `reason`: string, 1-500 chars (les presets admin tiennent largement dans cette taille).

### 3.6 Admin Next.js — `apps/admin/app/vehicles/`

Mirror exact de `/kyc` :

- **Layout** : header avec link "Véhicules" ajouté à côté de "KYC" + lien "Logout".
- **`page.tsx`** (server component) : fetch `/admin/vehicles?status=pending` via `adminFetch` helper (réutilise pattern KYC). Render `<VehicleTable items={...} />`. Pagination via query param `?page=N`.
- **`components/VehicleTable.tsx`** (server component) : table avec colonnes `[thumb (slot=front), Make Model Year, Host, Ville, Prix/j, Soumis le, Action]`. Lien "Examiner" → `/vehicles/<id>`.
- **`[id]/page.tsx`** (server component) : fetch `/admin/vehicles/:id`. Render `<VehicleDetailView vehicle={...} host={...} />`.
- **`[id]/components/VehicleDetailView.tsx`** (client component) : grille de 6 photos (slots fixes labelés en FR), tous les champs en lecture, boutons "Approuver" / "Refuser". "Refuser" ouvre `RejectReasonModal`.
- **`[id]/components/RejectReasonModal.tsx`** : 5 radio presets :
  1. "Photos floues ou inexploitables"
  2. "Annonce incomplète"
  3. "Plaque invalide ou non lisible"
  4. "Prix incohérent avec le marché"
  5. "Véhicule ne correspond pas aux photos"
  + champ texte "Autre" optional (si "Autre" coché, texte requis 1-500 chars).
  Submit → `rejectVehicle(id, finalReason)` Server Action.
- **`[id]/actions.ts`** : Server Actions `approveVehicle(id)` + `rejectVehicle(id, reason)`. Appellent `/admin/vehicles/:id/{approve,reject}` via `adminFetch`. Sur succès : `revalidatePath('/vehicles')` + `revalidatePath('/vehicles/${id}')` + `redirect('/vehicles')`.

Tokens design system : utilise `cp-card`, `cp-btn-primary` (Approuver), `cp-btn-terra` (Refuser), `cp-chip` pour status. Si `apps/admin` a déjà du Tailwind, on map les tokens en classes Tailwind dans `globals.css` ou via CSS custom properties.

### 3.7 NotificationsService extension (`apps/api/src/notifications/`)

Ajouts à `notifications.service.ts` :

```typescript
type NotifEvent =
  | { type: 'otp'; ... }
  | { type: 'kyc_submitted_agent'; ... }
  | { type: 'kyc_approved'; ... }
  | { type: 'kyc_rejected'; ... }
  | { type: 'vehicle_submitted_agent'; vehicleSummary: string; hostName: string; vehicleId: string }
  | { type: 'vehicle_approved'; vehicleSummary: string; userId: string; locale: 'fr' | 'en' }
  | { type: 'vehicle_rejected'; vehicleSummary: string; reason: string; userId: string; locale: 'fr' | 'en' };
```

Templates ajoutés à `templates.ts` (FR + EN, copie du spec parent §3.6).

Fallback chains :
- `vehicle_submitted_agent` : WhatsApp aux `KYC_AGENT_WHATSAPP_NUMBERS` (la même équipe modère).
- `vehicle_approved` / `vehicle_rejected` : FCM push → WhatsApp fallback → SMS fallback (réutilise la chaîne KYC).

`vehicleSummary` est généré par `vehicles.service.ts` au moment de la dispatch : `\`${year} ${make} ${model}\`` (ex: "2018 Toyota RAV4").

---

## 4. Tests

### 4.1 Backend (~15 unit + 1 e2e)

| Fichier | Test count | Couverture |
|---|---|---|
| `vehicles.service.spec.ts` | 6 | `create` succès / 409 plate dup / `update` refuse si pas hostUserId / `update` refuse si status != pending / `approve` audit + notif / `reject` audit + notif |
| `photos.service.spec.ts` | 3 | slot enum check, folder enforcement (url must contain `/vehicle-photos/<userId>/`), replace logic |
| `availability.service.spec.ts` | 4 | block set replacement, range query, idempotent PATCH, past dates rejected |
| `kyc-approved.guard.spec.ts` | 3 | bypass NODE_ENV !== production, kycStatus=approved passes, kycStatus≠approved blocks |
| `vehicles.e2e-spec.ts` | 2 | happy path (sign-in → POST /vehicles with 6 photos → admin approve → user.kycStatus etc. checked) + rejected path |

### 4.2 Admin (~3)

| Fichier | Couverture |
|---|---|
| `vehicles/components/VehicleTable.test.tsx` | render 0 items, render 1 item, render N items |
| `vehicles/[id]/actions.test.ts` | `approveVehicle` → fetch right path, `rejectVehicle` → validates reason non-empty, missing reason returns error |

### 4.3 Pas testés en 2A
- E2E mobile (Sprint 2B)
- Stress test ~10K availability rows (volume non réaliste pour MVP)
- E2E inter-apps via Playwright (deferred Sprint 5+)

---

## 5. Modifications du code Sprint 1.5 (intégration douce)

- `apps/api/src/notifications/notifications.service.ts` : ajout des 3 event types + switch cases. Mêmes fallback chains.
- `apps/api/src/notifications/templates.ts` : ajout des 3 templates FR + EN.
- `apps/api/src/common/guards/` : ajout `kyc-approved.guard.ts` (réutilisable).
- `apps/api/src/app.module.ts` : import `VehiclesModule`.
- `apps/admin/app/layout.tsx` (ou header component) : ajout du lien "Véhicules".
- `packages/db/src/schema/index.ts` : re-export des nouveaux tables.
- Migration `0002_sprint2.sql` : appliquée localement + checked-in.

**Aucune modification mobile en 2A** — c'est délibérément le périmètre 2B.

---

## 6. Risques et mitigations

| Risque | Mitigation |
|---|---|
| Migration Drizzle casse le schema Sprint 1 | Migration additive only — pas de DROP, pas d'ALTER sur tables existantes. Test sur DB locale avant commit. |
| `plate_number` unique trop strict (host re-test = collision) | Le PATCH /vehicles/:id permet l'édition, donc le host peut corriger. Si vehicle déjà soumis, il devra delete + recréer (deferred Sprint 5+). |
| Photos uploadées avant `POST /vehicles` deviennent orphelines si l'user abandonne le wizard | Cloudinary lifecycle rule à configurer hors-code : delete files in `carpool/vehicle-photos/` plus vieux que 7 jours et non référencés. Documenté dans le DoD. |
| Transactional `POST /vehicles` avec 6 photo inserts peut être lent | Acceptable : 6 inserts simples = < 100ms en local, ~300ms via réseau AOF. L'user voit un loader pendant le submit. |
| `KycApprovedGuard` bypass NODE_ENV peut survivre en staging par erreur | `NODE_ENV=production` doit être strictement set en staging et prod. Documenter dans README + healthcheck endpoint qui expose `NODE_ENV` pour vérification. |
| Admin approve / reject : notification host envoyée même si user injoignable (no FCM token, WhatsApp opt-out) | Chaîne fallback (push → WhatsApp → SMS). Si tout fail : log dans `notif_log` avec status `failed`, audit côté admin pour resolution manuelle. |
| Plate numbers AOF format non standard (DK-1234-AA vs 1234 AB 01) | Stockage as-is en text + uniqueness DB-enforced. Pas de normalisation côté backend en 2A. Mobile (Sprint 2B) gérera la saisie avec un placeholder informatif. |

---

## 7. Definition of Done

- [ ] Migration `0002_sprint2.sql` appliquée sur DB locale + checked-in, schéma Sprint 1 intact
- [ ] `VehiclesModule` complet : controllers + services + DTOs + KycApprovedGuard
- [ ] `POST /vehicles` avec 6 photos crée en une transaction (rollback si une photo échoue)
- [ ] `POST /vehicles/:id/photos` valide le folder `vehicle-photos/<currentUserId>/` (réutilise pattern Sprint 1.5)
- [ ] `PATCH /vehicles/:id/availability` idempotent — re-PATCH avec même set ne crée pas de duplicates
- [ ] Admin `/admin/vehicles` liste + détail + approve + reject fonctionnels via UI
- [ ] `RejectReasonModal` avec 5 presets + autre champ libre
- [ ] 3 nouveaux events Notifications : templates + fallback chains
- [ ] 15 unit tests + 1 e2e backend passent
- [ ] 3 tests admin passent
- [ ] Tous les tests Sprint 1.5 (23 mobile + 16 unit + 9 e2e backend) passent après merge
- [ ] Manuel : créer un vehicle via curl → approuver via admin UI → vérifier `notif_log` row pour `vehicle_approved`
- [ ] Documentation du Cloudinary lifecycle rule pour cleanup orphelins (note dans README ou ADR)

---

## 8. Hors-scope explicites (à clarifier pour éviter scope-creep)

- Tout le mobile (wizard, camera, calendar, draft Hive) — Sprint 2B
- Re-soumission post-rejet → user doit delete + recréer (Sprint 5+)
- Edition d'annonces déjà publiées → PATCH refusé si status != pending (Sprint 5+)
- Search/discovery côté guest — Sprint 3
- Reservation/booking — Sprint 4
- Tarification dynamique IA (Mistral Nemo) — Sprint 8
- Demi-journées calendar (AM/PM) — Sprint 5+ avec bookings réels
- Signalement par les guests — Sprint 5+
- Inspection terrain par agent — Sprint 5+

---

## 9. Dépendances vers Sprint 2B (mobile)

Sprint 2B consommera cette API. Pour faciliter Sprint 2B :

- `POST /vehicles` accepte `photos[]` en body → mobile fait 1 round-trip au submit
- Folder photos `vehicle-photos/<userId>/` → mobile upload sans connaître `vehicleId`
- `GET /users/me/vehicles` → mobile affiche la liste dans `MyListingsScreen` (déjà placeholder dans HomeShell)
- `KycApprovedGuard` bypass dev → mobile peut tester avec `SKIP_KYC=true`

Sprint 2B aura à brainstormer/spec : camera overlay 6 angles, calendar widget, Hive draft schema, gestion des erreurs réseau pendant upload batch.

---

*Spec rédigé après brainstorming · 2026-05-25 · à valider avant transition vers `writing-plans`.*
