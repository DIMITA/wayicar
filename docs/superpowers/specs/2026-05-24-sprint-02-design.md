# Sprint 2 — Vehicle Listing Design Spec

> Date de rédaction : 2026-05-24
> Sprint cible : Sprint 2 (US-06 + US-07 + US-08, 18 pts officiels, ~30-35 pts réalistes)
> Objectif : permettre à un host (KYC approved en Sprint 1) de créer une annonce véhicule complète — informations, équipements, règles, prix, photos guidées, calendrier de disponibilités — avec validation par un agent admin avant publication.

---

## 1. Contexte et objectif

Sprint 1 a livré le pipeline d'inscription (Auth + Profile + KYC + Notifications) sur Web + Admin + Mobile. Un user authentifié et validé KYC arrive sur `/home` (placeholder Sprint 1) mais ne peut rien faire d'utile encore.

Sprint 2 ajoute la **création d'annonces véhicule** côté host. C'est le premier flow productif de la plateforme : à la fin du sprint, des hosts peuvent réellement référencer leurs véhicules avec photos + calendrier, et un agent admin peut modérer ces annonces. Le sprint ne touche pas la recherche côté guest (US-09 = Sprint 3) ni la réservation (Sprint 4).

**Scope acté** (toutes les décisions prises en brainstorming) :
- **Champs form complet** per CLAUDE.md (~25 champs)
- **6 photos guidées** obligatoires (avant, arrière, gauche, droite, intérieur avant, intérieur arrière)
- **Calendrier simple block dates** (per-day granularity, pas de demi-journées)
- **Admin approval requis** (nouvelle page `apps/admin/vehicles` similaire au KYC)
- **Draft Hive local** (pattern réutilisé depuis KYC)
- **Réutilisation maximale Sprint 1** : Cloudinary signature, AdminAuthGuard, NotificationsService, camera overlay widget

**Hors scope Sprint 2** :
- Recherche / fiche guest (Sprint 3)
- Réservation + paiement KKiaPay (Sprint 4)
- Demi-journées calendar (Sprint 5+ avec bookings réels)
- Signalement par les guests (Sprint 5+)
- Édition d'annonces déjà publiées (Sprint 5+)
- Tarification dynamique IA (Sprint 8)

---

## 2. Décisions cadrantes

| # | Décision | Alternative écartée |
|---|---|---|
| 1 | **Form fields complet** (CLAUDE.md spec, ~25 champs sur 6 steps) | Trimmé MVP (12 champs) · minimal (5 champs) |
| 2 | **Calendrier simple block dates** (per-day) | Block + horaires/durée · demi-journées AM/PM |
| 3 | **Admin approval requis** (status pending → approved/rejected) | Auto-publish · auto-publish + signalement post-launch |
| 4 | **Draft persistence Hive local** (pattern KYC) | Backend draft API |
| 5 | **6 photos obligatoires** dans des slots fixes (front, rear, left, right, interior_front, interior_rear) | Nombre flexible · slots libres |
| 6 | **Cloudinary signed direct upload** depuis Flutter (réutilise pattern Sprint 1) | Proxy via NestJS |
| 7 | **Nouveau VehiclesModule NestJS** (vehicles + photos + availability sous-services) | 3 modules séparés |
| 8 | **Nouvelle page `apps/admin/vehicles`** symétrique à `/kyc` existante | Réutiliser /kyc avec onglet |
| 9 | **Réutilisation NotificationsService** avec 3 nouveaux events (`vehicle_submitted_agent`, `vehicle_approved`, `vehicle_rejected`) | Service notifications dédié |
| 10 | **Migration Drizzle 0002_sprint2.sql** additive (vehicles + vehicle_photos + vehicle_availability + vehicle_audit_log) | DROP + recréation |

---

## 3. Architecture

### 3.1 Additions au monorepo

```
carPool/
├── packages/db/src/
│   ├── schema/vehicles.ts                  NEW
│   ├── schema/index.ts                     MODIFIÉ (re-export)
│   └── migrations/0002_sprint2.sql         NEW (généré + appliqué)
│
├── apps/api/src/
│   └── vehicles/                           NEW MODULE
│       ├── vehicles.module.ts
│       ├── vehicles.controller.ts          POST /vehicles + PATCH/:id + POST/:id/publish + GET/me/vehicles
│       ├── vehicles.admin.controller.ts    /admin/vehicles list + detail + approve + reject
│       ├── vehicles.service.ts             CRUD + state machine
│       ├── photos.controller.ts            POST /vehicles/:id/photos + DELETE
│       ├── photos.service.ts               réutilise CloudinaryService
│       ├── availability.controller.ts      GET/PATCH /vehicles/:id/availability
│       ├── availability.service.ts
│       └── dto/                            create-vehicle.dto.ts, update-vehicle.dto.ts, add-photo.dto.ts, set-availability.dto.ts, reject-vehicle.dto.ts
│
├── apps/admin/app/vehicles/                NEW PAGES
│   ├── page.tsx                            liste pending
│   ├── [id]/
│   │   ├── page.tsx                        détail vehicle + 6 photos gallery + approve/reject
│   │   ├── actions.ts                      approveVehicle + rejectVehicle Server Actions
│   │   └── components/
│   │       ├── VehicleDetailView.tsx
│   │       └── RejectReasonModal.tsx       (réutilise pattern KYC)
│   └── components/
│       └── VehicleTable.tsx
│
└── apps/mobile/lib/features/listing/       NEW FEATURE
    ├── data/
    │   ├── listing_repository.dart         POST /vehicles, PATCH, publish, calendar, photos
    │   └── listing_dto.dart                ListingDraftDto for backend payload
    ├── domain/
    │   ├── listing_draft.dart              Hive model (manual adapter, typeId=1)
    │   └── vehicle_photo_slot.dart         enum
    ├── application/
    │   └── listing_controller.dart         Riverpod StateNotifier
    └── presentation/
        ├── listing_intro_screen.dart                  /home host action
        ├── listing_step1_basics_screen.dart           marque, modèle, année, immat, km
        ├── listing_step2_specs_screen.dart            carburant, boîte, places, clim
        ├── listing_step3_equipment_screen.dart        équipements + règles
        ├── listing_step4_photos_screen.dart           overlay caméra 6 angles séquentiels
        ├── listing_step5_pricing_screen.dart          prix/jour + chauffeur + livraison
        ├── listing_step6_availability_screen.dart     calendar block dates
        ├── listing_review_screen.dart                 récap avant submit
        ├── listing_pending_screen.dart                attente validation admin
        └── widgets/
            ├── step_indicator.dart                    1/6 progress bar
            └── photo_slot_card.dart                   1 carte par slot avec status (todo/done/retake)
```

### 3.2 Schéma DB (`packages/db/src/schema/vehicles.ts`)

```typescript
import { pgTable, uuid, text, integer, boolean, numeric, jsonb, date, timestamp, check, unique, index } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';

export const vehicles = pgTable('vehicles', {
  id:                  uuid('id').primaryKey().defaultRandom(),
  hostUserId:          uuid('host_user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),

  // Basics (Step 1)
  make:                text('make').notNull(),
  model:               text('model').notNull(),
  year:                integer('year').notNull(),
  plateNumber:         text('plate_number').notNull().unique(),
  mileageKm:           integer('mileage_km').notNull(),

  // Specs (Step 2)
  fuelType:            text('fuel_type').notNull(),       // essence | diesel | hybrid | electric
  transmission:        text('transmission').notNull(),    // manual | auto
  seats:               integer('seats').notNull(),
  acAvailable:         boolean('ac_available').notNull(),

  // Equipment + rules (Step 3)
  equipment:           jsonb('equipment').notNull().default(sql`'[]'::jsonb`),  // ['gps','bluetooth','usb','baby_seat','roof_rack']
  kmIncludedPerDay:    integer('km_included_per_day').notNull().default(200),
  extraKmPriceFcfa:    integer('extra_km_price_fcfa').notNull().default(0),
  smokingForbidden:    boolean('smoking_forbidden').notNull().default(true),
  petsForbidden:       boolean('pets_forbidden').notNull().default(false),

  // Pricing (Step 5)
  dailyPriceFcfa:      integer('daily_price_fcfa').notNull(),
  withDriverAvailable: boolean('with_driver_available').notNull().default(false),
  driverDailyPriceFcfa:integer('driver_daily_price_fcfa'),

  // Location + delivery (Step 5)
  pickupAddress:       text('pickup_address').notNull(),
  pickupLat:           numeric('pickup_lat', { precision: 9, scale: 6 }),
  pickupLng:           numeric('pickup_lng', { precision: 9, scale: 6 }),
  deliveryRadiusKm:    integer('delivery_radius_km').notNull().default(0),

  // State machine
  status:              text('status').notNull().default('pending'),  // pending | approved | rejected
  rejectReason:        text('reject_reason'),
  agentId:             uuid('agent_id'),                              // FK admin_users.id (app-level enforcement)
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
  slot:      text('slot').notNull(),  // front | rear | left | right | interior_front | interior_rear
  url:       text('url').notNull(),   // Cloudinary
  orderIdx:  integer('order_idx').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  slotCheck:     check('vehicle_photos_slot_check', sql`${t.slot} in ('front','rear','left','right','interior_front','interior_rear')`),
  vehicleSlotUnique: unique('vehicle_photos_vehicle_slot_unique').on(t.vehicleId, t.slot),
}));

export const vehicleAvailability = pgTable('vehicle_availability', {
  id:        uuid('id').primaryKey().defaultRandom(),
  vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'cascade' }).notNull(),
  date:      date('date').notNull(),
  status:    text('status').notNull().default('blocked'),  // blocked (default disponible si pas de row)
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  vehicleDateUnique: unique('availability_vehicle_date_unique').on(t.vehicleId, t.date),
  statusCheck:       check('availability_status_check', sql`${t.status} in ('blocked')`),
}));

export const vehicleAuditLog = pgTable('vehicle_audit_log', {
  id:        uuid('id').primaryKey().defaultRandom(),
  vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'cascade' }).notNull(),
  adminId:   uuid('admin_id').notNull(),  // FK enforced app-level
  action:    text('action').notNull(),    // viewed | approved | rejected
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  actionCheck: check('vehicle_audit_action_check', sql`${t.action} in ('viewed','approved','rejected')`),
}));

export type VehicleRow = typeof vehicles.$inferSelect;
export type VehicleInsert = typeof vehicles.$inferInsert;
export type VehiclePhotoRow = typeof vehiclePhotos.$inferSelect;
```

Note : la disponibilité est modélisée par "blocked dates" (row par date bloquée). Par défaut le véhicule est disponible. Une réservation future (Sprint 4) ajoutera des rows. Volume estimé : un host bloque ~30 dates par véhicule par an → ~30 rows × N véhicules — négligeable.

### 3.3 Backend NestJS — VehiclesModule

**Endpoints user-facing** (tous derrière `AuthGuard('jwt')` + check `user.kycStatus === 'approved'`) :

| Méthode | Path | Description |
|---|---|---|
| POST | `/vehicles` | Crée vehicle en status `pending` (le body contient tous les champs du form complet) |
| PATCH | `/vehicles/:id` | Édite si `vehicle.hostUserId === currentUser.id` ET `status === 'pending'` |
| GET | `/users/me/vehicles` | Liste les vehicles du host courant |
| POST | `/vehicles/:id/photos` | Ajout/replace photo dans un slot. Body : `{ slot, url, orderIdx }` |
| DELETE | `/vehicles/:id/photos/:photoId` | Suppression photo |
| GET | `/vehicles/:id/availability?from=YYYY-MM-DD&to=YYYY-MM-DD` | Retourne liste des dates bloquées dans la fenêtre |
| PATCH | `/vehicles/:id/availability` | Body : `{ blocked: [date1, date2, ...] }`. Remplace l'ensemble des blocks (idempotent) |

**Endpoints admin** (derrière `AdminAuthGuard`) :

| Méthode | Path | Description |
|---|---|---|
| GET | `/admin/vehicles?status=pending&page=N` | Liste paginée des vehicles en attente |
| GET | `/admin/vehicles/:id` | Détail + photos + host info |
| PATCH | `/admin/vehicles/:id/approve` | Approve + audit log + notification host |
| PATCH | `/admin/vehicles/:id/reject` | Body : `{ reason }`. Reject + audit log + notification host |

**State machine** : pending → approved | rejected. Pas de transition back vers pending (la rééd nécessite que le host édite et resoumet — out of scope Sprint 2).

**Sécurité** :
- Le host ne peut PATCH que ses propres vehicles
- Les photos URL sont validées : doivent être dans le folder Cloudinary `vehicles/<vehicleId>/`
- `plateNumber` est unique au niveau DB — collision → 409 Conflict
- Le check `user.kycStatus === 'approved'` est dans un guard custom `KycApprovedGuard` (réutilisable au-delà de Sprint 2)

### 3.4 Mobile Flutter — flow listing

**Trigger** : sur `/home` (placeholder Sprint 1), ajout d'un bouton "Lister une voiture" visible uniquement si `user.role` inclut `'host'` ou `'both'`.

**Multi-step flow** (GoRouter routes sous `/listing/*`) :

```
/listing                  ListingIntroScreen     → reprend draft Hive OU démarre nouveau
/listing/basics           Step1                  → make, model, year, plate, mileage
/listing/specs            Step2                  → fuel, transmission, seats, ac
/listing/equipment        Step3                  → equipment checkboxes + rules
/listing/photos           Step4                  → camera overlay séquentielle 6 slots
/listing/pricing          Step5                  → price, driver, address, delivery_radius
/listing/availability     Step6                  → calendar (table_calendar package), tap pour block
/listing/review           ListingReviewScreen    → récap + bouton "Soumettre"
/listing/pending          ListingPendingScreen   → poll GET /users/me/vehicles toutes les 30s
```

**Draft persistence Hive** :
- Box `listing_draft` (typeId=1), une seule entrée à la fois (key = `'current'`)
- Sauvegarde à chaque transition d'étape
- Si l'app crash ou est fermée, au prochain `ListingIntroScreen` propose "Reprendre"
- Une fois soumis avec succès, le draft est supprimé

**Photos guidées** :
- Réutilise `kyc_doc_capture_screen.dart` widget pattern (camera + overlay)
- 6 slots séquentiels, chaque slot a un overlay différent (angle indiqué + texte d'aide)
- L'overlay pour `front` montre une silhouette frontale, pour `interior_front` un cadre tableau de bord, etc.
- Upload : à la capture, le path local est sauvé dans Hive. À la transition vers Step 5, l'écran fait l'upload Cloudinary batch (réutilise `CloudinaryUploader` de Sprint 1)
- Si l'upload échoue, retry button sur le slot concerné

**Calendar (Step 6)** :
- Package `table_calendar` (~10K stars, maintenu)
- Vue mensuelle, tap sur date la bascule blocked/available
- Les dates avant aujourd'hui sont grisées (non interactives)
- Bouton "Bloquer une période" ouvre un range picker pour bloquer 5+ jours d'un coup

**Submit (ListingReviewScreen)** :
1. POST /vehicles avec tous les champs (status = pending direct)
2. Pour chaque slot photo : POST /vehicles/:id/photos avec slot + url Cloudinary + orderIdx
3. PATCH /vehicles/:id/availability avec `{ blocked: [date1, date2, ...] }`
4. Sur succès : delete Hive draft, navigate to /listing/pending

### 3.5 Admin Next.js — page /vehicles

Structure miroir de `/kyc` existant (Sprint 1) :

```
apps/admin/app/vehicles/
├── page.tsx                  liste paginated des pending vehicles (make, model, host name, soumis le, "Examiner")
├── [id]/
│   ├── page.tsx              détail : photos gallery 6 slots, host info, all fields, approve/reject buttons
│   ├── actions.ts            Server Actions approveVehicle + rejectVehicle (proxy → apps/api avec service token)
│   └── components/
│       ├── VehicleDetailView.tsx       client component
│       └── RejectReasonModal.tsx       réutilise pattern KYC (presets: "Photos floues", "Annonce incomplète", "Plaque invalide", "Prix incohérent")
└── components/
    └── VehicleTable.tsx                liste avec colonnes
```

Le menu admin (header) ajoute un lien "Vehicles" à côté de "KYC".

### 3.6 Notifications (extension Sprint 1)

3 nouveaux events ajoutés au `NotifEvent` union :
- `vehicle_submitted_agent` → WhatsApp aux numéros `KYC_AGENT_WHATSAPP_NUMBERS` (réutilise la même liste)
- `vehicle_approved` → FCM push → WhatsApp fallback → SMS fallback (chaîne KYC réutilisée)
- `vehicle_rejected` → idem avec reason

Templates ajoutés à `apps/api/src/notifications/templates.ts` :

```typescript
vehicleSubmittedToAgent: (vehicleSummary: string, hostName: string, kycId: string): string =>
  `[carPool] Nouvelle annonce véhicule à valider — ${vehicleSummary} par ${hostName}. admin.carpool.app/vehicles`,

vehicleApproved: (locale: 'fr'|'en', vehicleSummary: string): { title: string; body: string } =>
  locale === 'fr'
    ? { title: 'Annonce publiée ✅', body: `Votre annonce ${vehicleSummary} est en ligne.` }
    : { title: 'Listing live ✅', body: `Your listing ${vehicleSummary} is now live.` },

vehicleRejected: (locale: 'fr'|'en', vehicleSummary: string, reason: string): { title: string; body: string } =>
  locale === 'fr'
    ? { title: 'Annonce refusée', body: `${vehicleSummary} — Raison : ${reason}. Modifie et resoumets.` }
    : { title: 'Listing rejected', body: `${vehicleSummary} — Reason: ${reason}. Edit and resubmit.` },
```

---

## 4. Tests

### 4.1 Backend NestJS (~15 nouveaux tests)

| Type | Fichier | Couverture |
|---|---|---|
| Unit | `vehicles.service.spec.ts` | CRUD + state transitions + KycApprovedGuard logic (mock DB) |
| Unit | `photos.service.spec.ts` | Slot validation, folder enforcement, replace logic |
| Unit | `availability.service.spec.ts` | Block/unblock dates, range query, idempotent PATCH |
| E2E | `vehicles.e2e-spec.ts` | POST vehicle → POST photos × 6 → PATCH availability → admin approve → status flow verified |

### 4.2 Admin (~3 nouveaux tests)

- `vehicles/components/VehicleTable.test.tsx` — render avec 0 et N items
- `vehicles/[id]/actions.test.ts` — `approveVehicle` appelle adminFetch avec bon path, `rejectVehicle` valide la reason

### 4.3 Mobile Flutter (~5 nouveaux tests)

- `listing_intro_screen_test.dart` — render avec et sans draft
- `listing_step1_basics_screen_test.dart` — validation des champs (year between 1990 et année courante, mileage > 0)
- `listing_controller_test.dart` — state transitions
- `listing_draft_test.dart` — Hive adapter write/read round-trip
- Pas de widget test pour les écrans camera (non-testable sans device)

### 4.4 Tests hors scope Sprint 2

- E2E inter-apps via Playwright (complexe à orchestrer, voir Sprint 5+)
- Integration test mobile complet (nécessite Postgres + apps/api + Cloudinary credentials)
- Stress test calendar avec ~10K dates bloquées (volume non réaliste)

---

## 5. Modifications du code Sprint 1 (intégration douce)

- `apps/api/src/notifications/notifications.service.ts` : ajout du switch case pour les 3 nouveaux events. Mêmes fallback chains.
- `apps/api/src/notifications/templates.ts` : ajout des 3 templates.
- `apps/api/src/common/guards/` : ajout `kyc-approved.guard.ts` (vérifie `req.user.userId` a `users.kycStatus === 'approved'`). Réutilisé partout où on a besoin de "host vérifié uniquement".
- `apps/admin/app/layout.tsx` ou un header component : ajout du lien "Vehicles" à côté de "KYC".
- `apps/mobile/lib/core/router/app_router.dart` : ajout des routes `/listing/*` avec un guard supplémentaire (host role + kyc approved).
- `apps/mobile/lib/features/home/presentation/home_screen.dart` (Sprint 1 placeholder) : ajout bouton "Lister une voiture" conditionnel.

---

## 6. Risques et mitigation

| Risque | Mitigation |
|---|---|
| Flutter pas validé en E2E réel post-Sprint 1 (dette héritée) | Avant de finir Sprint 2, smoke manuel : POST /vehicles depuis Flutter sur un Postgres + api local up |
| Plaque immatriculation unique trop strict (host re-test = collision) | Le PATCH /vehicles/:id permet l'édition. Pas de UPSERT à la création (le host doit éditer son draft si rejet). |
| Calendar package `table_calendar` peut casser entre versions Flutter | Pin une version stable (^3.1.x) au moment du dev |
| Upload de 6 photos × ~3 Mo = ~18 Mo sur réseau 3G AOF | Compression côté Flutter via `image` package avant upload (target 1200px de large, qualité 80) |
| Hive `listing_draft` typeId=1 (KYC est typeId=0) — collision si mauvais isolation | Bien vérifier typeId unique par modèle Hive du projet |
| Vehicles sans photos approuvées en DB (state inconsistent) | Validation `vehicles.service.ts` au POST /publish : refuse si < 6 photos uploadées |

---

## 7. Definition of Done

- [ ] Migration `0002_sprint2.sql` appliquée sans casser le schéma Sprint 1
- [ ] `apps/api/src/vehicles` module complet, 15+ tests unitaires + 1 E2E passent
- [ ] Host (Flutter) peut compléter le flow 6 steps + soumettre une annonce
- [ ] Draft Hive survit à un kill app — au relaunch, "Reprendre" propose l'écran exact où on était
- [ ] Les 6 photos sont uploadées sur Cloudinary sous `vehicles/<vehicleId>/`
- [ ] Calendar block dates : tap sur une date la bloque ; tap à nouveau la débloque ; tout est persisté backend
- [ ] Admin reçoit notification WhatsApp à la soumission, peut consulter `admin.carpool.app/vehicles`, voir les photos, et approve/reject
- [ ] Host reçoit FCM push + WhatsApp à l'approbation et au rejet (avec raison)
- [ ] Notifications `notif_log` étendu avec les 3 nouveaux event_type
- [ ] `apps/web` non touché (sprint backend + mobile + admin uniquement)
- [ ] Tous les tests Sprint 1 (89 actuels) passent après merge
- [ ] Manuel : 1 annonce créée + approuvée end-to-end sur un Android physique réel

---

## 8. Sprint 2 + Sprint 1 = dette technique à régulariser

Ce spec assume que Sprint 1 fonctionne. **Avant de merger Sprint 2 sur main, valider :**
1. Stack complet `docker compose up -d` réussit (postgres + api + admin + web + nginx + certbot)
2. Flutter app envoie OTP réel → reçoit code par SMS Twilio → JWT issued → /users/me retourne le bon user
3. KYC submission de bout en bout : photos → Cloudinary → POST /kyc/submit → admin valide → user reçoit notification

Si Sprint 1 n'est pas validable, Sprint 2 ne peut pas l'être non plus. C'est explicite.

---

## 9. Skills à éventuellement mettre à jour

- `.claude/skills/flutter-dart.md` : ajout pattern multi-step form avec Hive draft (le mentionner si pas déjà documenté)
- `.claude/skills/nestjs-backend.md` : ajout exemple state machine pending/approved/rejected (cf. KYC + Vehicles)

Pas de nouvelle skill à créer.

---

*Spec rédigé après brainstorming · 2026-05-24 · à valider avant transition vers `writing-plans`.*
