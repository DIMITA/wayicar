# Sprint 2B — Vehicle Listing : Mobile Wizard

> Date : 2026-05-25
> Sprint cible : Sprint 2B (sous-sprint mobile, ~28-32 pts)
> Parent spec : [`2026-05-24-sprint-02-design.md`](2026-05-24-sprint-02-design.md) (Sprint 2 vue d'ensemble)
> Sprint 2A (mergé) : [`2026-05-25-sprint-02-A-backend-admin-design.md`](2026-05-25-sprint-02-A-backend-admin-design.md)

---

## 1. Contexte

Sprint 2A a livré l'API NestJS `VehiclesModule` + l'admin Next.js de modération. Côté backend, un host peut maintenant `POST /vehicles` (avec 6 photos en body) et un admin peut approuver/refuser via UI.

Sprint 2B livre le flow mobile Flutter qui consomme cette API : wizard 6 étapes avec capture photo guidée séquentielle, calendrier de blocage, persistance Hive draft, et l'écran `MyListingsScreen` réel (actuellement placeholder dans HomeShell de Sprint 1.5).

À la fin du Sprint 2B, un host (rôle `host` ou `both` après onboarding) peut créer son annonce de bout en bout depuis l'app mobile. L'admin reçoit la notification, modère sur l'admin Next.js, et le host est notifié du résultat.

## 2. Décisions cadrantes (Sprint 2B spécifique)

| # | Décision | Pourquoi |
|---|---|---|
| 1 | **Wizard architecture : state-driven router (pattern Sprint 1.5)** | Chaque étape = sa route GoRouter. `ListingDraftController` StateNotifier détient l'état. Back natif iOS/Android marche tout seul. Deep-link gratuit. Reprise après kill app via Hive draft hydraté au mount. |
| 2 | **Hive draft local jusqu'au submit final** (typeId=1) | Aligné Sprint 2A : `POST /vehicles` accepte les 6 photos[] dans le body. Les photos sont uploadées au folder user-scope `carpool/vehicle-photos/<userId>/` *pendant* le wizard ; tout le reste est local jusqu'au submit du Review screen. |
| 3 | **6e slot photo = `odometer` (Compteur km)** au lieu de `interior_rear` | Preuve anti-fraude AOF : photo du tableau de bord avec compteur visible = valide le km annoncé. Patch DB mini-migration 0003 dans Sprint 2B. |
| 4 | **Labels photo style mockup carPool** : Avant / Côté D / Arrière / Côté G / Intérieur / Compteur | Cohérent avec `carPool/host.jsx`. Direct, court, francophone AOF. |
| 5 | **Capture photo séquentielle full-screen** (pas grille) | L'user est guidé pas à pas. À la fin des 6 captures, grille récap read-only avec lien retake par slot. Plus directif que la grille libre mais réduit les ratés. |
| 6 | **Overlay caméra = silhouette SVG par slot** | 6 assets SVG (avant/arrière/côté D/côté G/intérieur/compteur) en `assets/overlays/`. Visuellement guide le cadrage. Plus de travail design mais qualité des soumissions accrue. |
| 7 | **Calendar = vue mensuelle tap-to-toggle** (`table_calendar` ^3.1.x) | Tap sur une date future = bascule bloqué/disponible. Skip-able (le host peut soumettre avec 0 dates bloquées). Pas de range picker en MVP. |
| 8 | **MyListingsScreen = empty state simple + ghost button** | Pas de FAB. Empty state = illustration + "+ Ajouter une voiture" centré. Liste = cards avec badge statut (Publiée / En attente / Refusée + raison) + ghost button "+ Ajouter" en bas. |

## 3. Architecture

### 3.1 Additions au monorepo

```
apps/mobile/lib/features/listing/                NEW FEATURE
├── application/
│   ├── listing_draft_controller.dart            StateNotifier + Hive sync
│   └── current_user_vehicles_provider.dart      FutureProvider GET /users/me/vehicles
├── data/
│   ├── listing_repository.dart                  POST /vehicles + photo upload signature
│   └── vehicle_photo_uploader.dart              image_picker → image_cropper → Cloudinary
├── domain/
│   ├── listing_draft.dart                       Hive model (manual adapter, typeId=1)
│   ├── photo_slot.dart                          enum {front,rear,left,right,interior_front,odometer}
│   └── vehicle_summary.dart                     model returned by /users/me/vehicles
└── presentation/
    ├── listing_intro_screen.dart                /listing — resume draft ou start fresh
    ├── listing_step1_basics_screen.dart         /listing/basics
    ├── listing_step2_specs_screen.dart          /listing/specs
    ├── listing_step3_equipment_screen.dart      /listing/equipment
    ├── listing_step4_photos_screen.dart         /listing/photos — grille récap
    ├── listing_step4_camera_screen.dart         /listing/photos/capture — caméra full-screen
    ├── listing_step5_pricing_screen.dart        /listing/pricing
    ├── listing_step6_availability_screen.dart   /listing/availability
    ├── listing_review_screen.dart               /listing/review
    ├── listing_pending_screen.dart              /listing/pending
    └── widgets/
        ├── listing_progress_indicator.dart      "Étape N sur 6" + LinearProgressIndicator
        ├── photo_slot_overlay.dart              silhouette SVG par slot
        └── vehicle_card.dart                    card pour MyListingsScreen avec badge

apps/mobile/lib/features/home/presentation/tabs/
└── my_listings_screen.dart                      MODIFY — remplace placeholder par implém réelle

apps/mobile/lib/core/router/
├── routes.dart                                  ADD /listing/* routes
└── app_router.dart                              ADD /listing GoRoutes + role guard

apps/mobile/assets/overlays/                     NEW
├── front.svg
├── rear.svg
├── left.svg
├── right.svg
├── interior_front.svg
└── odometer.svg

apps/mobile/pubspec.yaml                         MODIFY — add table_calendar, declare assets/overlays/

apps/mobile/integration_test/
└── listing_wizard_test.dart                     NEW happy path

apps/mobile/test/features/listing/               NEW
├── domain/listing_draft_test.dart               Hive adapter round-trip
├── application/listing_draft_controller_test.dart
└── presentation/
    ├── listing_intro_screen_test.dart
    ├── listing_step1_basics_screen_test.dart
    ├── listing_step5_pricing_screen_test.dart
    ├── listing_step6_availability_screen_test.dart
    └── my_listings_screen_test.dart
```

### 3.2 Backend patches (Sprint 2B, pas un sous-sprint séparé)

```
packages/db/src/migrations/0003_vehicle_photos_odometer.sql  NEW
apps/api/src/vehicles/
├── dto/vehicle-photo.dto.ts                MODIFY — enum value
├── dto/add-photo.dto.ts                    MODIFY — enum value
└── vehicles.service.ts                     MODIFY — REQUIRED_SLOTS const
apps/api/test/vehicles.e2e-spec.ts          MODIFY — test data
apps/api/src/vehicles/photos.service.spec.ts MODIFY — test data
apps/admin/app/vehicles/[id]/components/VehicleDetailView.tsx MODIFY — SLOT_LABEL
```

### 3.3 Hive draft model

Une seule entrée dans `listing_draft` Hive box, key `'current'`. Adapter manuel (pas de `hive_generator` — incompatible avec `riverpod_generator` sur Dart 3.12).

```dart
class ListingDraft {
  String? make;
  String? model;
  int? year;
  String? plateNumber;
  int? mileageKm;
  String? fuelType;          // essence|diesel|hybrid|electric
  String? transmission;      // manual|auto
  int? seats;
  bool? acAvailable;
  List<String> equipment;    // ['gps','bluetooth',...]
  int kmIncludedPerDay;      // default 200
  int extraKmPriceFcfa;      // default 0
  bool smokingForbidden;     // default true
  bool petsForbidden;        // default false
  int? dailyPriceFcfa;
  bool withDriverAvailable;
  int? driverDailyPriceFcfa;
  String? pickupAddress;
  int deliveryRadiusKm;      // default 0
  Map<String, String> photoUrls;  // slot → Cloudinary secure_url
  List<String> blockedDates;      // YYYY-MM-DD
  String currentStep;             // 'basics'|'specs'|...|'review'
  DateTime updatedAt;
}
```

`typeId: 1` (KYC est `typeId: 0`). L'adapter sérialise/désérialise via `read(reader)` et `write(writer, obj)`. La box est ouverte au démarrage de l'app dans `main.dart` à côté de la KYC box.

### 3.4 ListingDraftController (Riverpod StateNotifier)

```dart
class ListingDraftController extends StateNotifier<ListingDraft?> {
  ListingDraftController(this._box) : super(_box.get('current')) {}

  Future<void> hydrate() async {
    state = _box.get('current');
  }

  Future<void> updateBasics({...}) async {
    final next = (state ?? ListingDraft.empty()).copyWith(...);
    next.currentStep = 'specs';
    next.updatedAt = DateTime.now();
    await _box.put('current', next);
    state = next;
  }

  // updateSpecs, updateEquipment, addPhoto(slot, url), removePhoto(slot),
  // updatePricing, setBlockedDates, advanceTo(step), clear()
}

final listingDraftControllerProvider = StateNotifierProvider<ListingDraftController, ListingDraft?>((ref) {
  final box = ref.watch(listingDraftBoxProvider);
  return ListingDraftController(box);
});
```

Toutes les méthodes persistent dans Hive avant de mettre à jour le state — pas de drift cache/disk.

### 3.5 Router — routes + guards

`routes.dart` ajoute :
```dart
static const listingIntro            = '/listing';
static const listingBasics           = '/listing/basics';
static const listingSpecs            = '/listing/specs';
static const listingEquipment        = '/listing/equipment';
static const listingPhotos           = '/listing/photos';
static const listingPhotosCapture    = '/listing/photos/capture';
static const listingPricing          = '/listing/pricing';
static const listingAvailability     = '/listing/availability';
static const listingReview           = '/listing/review';
static const listingPending          = '/listing/pending';
```

`app_router.dart` ajoute les `GoRoute` correspondantes + un guard sur la branche `/listing/*` :
- Si user n'est pas `host` ou `both` → redirect `/home`
- Si user pas KYC approved ET pas `_skipKyc` → redirect `/onboarding/kyc/intro` (Sprint 2A backend retourne 403 mais l'UX mobile doit éviter d'y arriver)
- Sub-route skip-forward : `/listing/pricing` accessible uniquement si `draft.currentStep` ≥ `pricing` (sinon redirect au step actuel) — empêche deep-link sur une étape pas encore atteinte

## 4. Wizard step UX détaillé

### 4.1 Chrome commun
- AppBar : flèche back natif + `WizardProgressIndicator(currentStep: N, totalSteps: 6)` (`Étape N sur 6` + LinearProgressIndicator)
- Bouton "Continuer" sticky en bas, désactivé tant que step pas valide
- Sauvegarde Hive automatique à chaque champ modifié (debounced 300ms)

### 4.2 Intro `/listing`
- Titre `Mettre une voiture en location`
- Si `draft != null` :
  - "Reprendre le brouillon" (primary terra) → router vers `draft.currentStep`
  - "Recommencer à zéro" (ghost) → `controller.clear()` puis `/listing/basics`
- Sinon : "Démarrer" (primary) → `/listing/basics`

### 4.3 Step 1 `/listing/basics` — Identité véhicule
- TextField marque (1-60), modèle (1-60), année (number, 1990-2027), plaque immatriculation (1-20 chars), kilométrage (number, 0-1_000_000)
- Validation client : tous requis non vides + year dans range. Plaque format AOF varié, pas de regex strict — uniqueness vérifiée serveur (409 → bandeau "Cette plaque est déjà utilisée")

### 4.4 Step 2 `/listing/specs` — Caractéristiques
- DropdownButtonFormField carburant : Essence / Diesel / Hybride / Électrique
- DropdownButtonFormField boîte : Manuelle / Automatique
- Stepper places 2-9 (default 5)
- SwitchListTile clim (default true)

### 4.5 Step 3 `/listing/equipment` — Équipement + règles
- FilterChip multi-select : GPS / Bluetooth / USB / Siège bébé / Galerie de toit
- TextField numérique km inclus/jour (default 200)
- TextField numérique tarif km supplémentaire FCFA (default 0)
- SwitchListTile fumeur interdit (default true)
- SwitchListTile animaux interdits (default false)

### 4.6 Step 4 `/listing/photos` — Photos guidées

**Flow** :
- Si `draft.photoUrls` vide → router push automatique `/listing/photos/capture` au mount
- Sinon → grille récap des 6 slots avec mini-vignettes (uploaded) + texte "Tout est OK ? Tape sur une photo pour la refaire."
- Bouton "Continuer" actif uniquement quand `draft.photoUrls.length == 6`

**Caméra `/listing/photos/capture`** :
- Plein écran noir, preview caméra
- Top bar : ✕ (quitter → `/listing/photos`) + chip `{N}/6 — {slot label}` + "Passer" (top right)
- Overlay : `<SvgPicture.asset('assets/overlays/{slot}.svg')` en blanc semi-transparent, centré
- Texte sous l'overlay : `Cadre l'avant dans la silhouette` (variable selon slot)
- Bouton capture central + icône galerie (importer existante) + flip caméra
- Au capture : crop carré 1:1 (`image_cropper`) → demande signature `POST /users/me/vehicle-photo/upload-signature` (publicId `vehicle-<slot>-<timestamp>`) → upload Cloudinary direct → URL stockée dans Hive draft → `controller.addPhoto(slot, url)` → avance au slot suivant (ou retour à `/listing/photos` au 6e)
- Erreur upload : toast "Échec upload, réessaye" + reset au slot courant

**Ordre des slots** : `[front, right, rear, left, interior_front, odometer]` (matche le mockup carPool).

### 4.7 Step 5 `/listing/pricing` — Prix + chauffeur + lieu
- TextField numérique `Prix par jour (FCFA)` min 1000
- SwitchListTile `Proposer ma voiture avec chauffeur` — si ON, révèle un second TextField `Prix chauffeur par jour (FCFA)` (required quand switch ON)
- TextField multiline `Adresse de remise`
- Stepper `Rayon de livraison (km)` 0-50 (default 0 = pas de livraison)

### 4.8 Step 6 `/listing/availability` — Calendrier
- `TableCalendar` (`table_calendar` ^3.1.x), vue mensuelle, locale français
- `firstDay`: aujourd'hui ; `lastDay`: +1 an
- Jours passés : grisés, non-cliquables
- Aujourd'hui : border 2px cocoa
- Tap sur date future : bascule blocked (background terra) / available (background blanc) ; mise à jour immédiate de `draft.blockedDates`
- Legend en bas (Disponible carré blanc / Bloqué carré terra)
- "Continuer" actif quel que soit le count blocked

### 4.9 Review `/listing/review` — Récap avant submit
- Card véhicule en haut : photo `front` thumbnail + `{year} {make} {model}` + prix mono `{dailyPriceFcfa} F / jour`
- Sections lecture seule : Caractéristiques, Équipement, Règles, Chauffeur, Lieu
- Mini-calendar 2 mois affichant les dates bloquées (read-only)
- Bandeau d'erreur sticky en haut si POST a échoué
- Bouton "Soumettre l'annonce" sticky bas, disabled pendant POST
- Sur succès : `controller.clear()` (delete Hive) → router push `/listing/pending` (replace)
- Sur erreur réseau : bandeau "Connexion impossible — Réessayer" ; le draft reste intact

### 4.10 Pending `/listing/pending` — Post-submit
- Illustration centrale (silhouette voiture + check mark sage)
- Titre : `Annonce envoyée à la modération`
- Sous-texte : `Tu seras notifié dès que c'est validé. Habituellement < 24h.`
- Bouton primary "Voir mes annonces" → `/home` (HomeShell tab MyListings)
- Polling : `currentUserVehiclesProvider` re-fetch toutes les 30s tant que cet écran est monté. Si le dernier vehicle créé passe de `pending` à `approved` ou `rejected` :
  - SnackBar `Ton annonce a été approuvée 🎉` (sage) ou `Ton annonce a été refusée — voir détails` (terra)
  - Push automatique vers `/home` (MyListings) après 2s

## 5. MyListingsScreen — implémentation réelle

Remplace le placeholder Sprint 1.5 dans `apps/mobile/lib/features/home/presentation/tabs/my_listings_screen.dart`.

**Empty state** :
- Illustration vide centrée + texte `Tu n'as pas encore mis de véhicule en location. Ça prend ~5 min : photos, prix, calendrier.`
- Bouton primary "+ Ajouter une voiture" → `/listing`

**Liste** :
- Header : `{count} annonce{s}` + sous-texte conditionnel (`X en attente`)
- Pull-to-refresh
- Pour chaque vehicle : `VehicleCard` :
  - Bandeau photo (slot `front` Cloudinary URL ou fallback gradient cocoa)
  - Badge top-right : "Publiée" (sage), "En attente" (ochre), ou "Refusée" (bad)
  - Title `{year} {make} {model}`
  - Meta `{city} · {seats} places · {transmission} · {fuelType}`
  - Prix mono `{dailyPriceFcfa} F / jour`
  - Si refusée : ligne italique terra `{rejectReason} — Modifie et resoumets` (Sprint 5+ permettra l'édition, pour l'instant message informatif)
  - Tap sur card → no-op en Sprint 2B (détail/édition = Sprint 5+)
- Ghost button en bas `+ Ajouter une voiture` → `/listing`

**Source de données** : `currentUserVehiclesProvider = FutureProvider<List<VehicleSummary>>` qui appelle `GET /users/me/vehicles` via `ListingRepository`. Cache 30s ; invalidé après submit dans `/listing/review`.

## 6. Backend patch — slot `odometer`

### 6.1 Migration `0003_vehicle_photos_odometer.sql`

```sql
ALTER TABLE vehicle_photos DROP CONSTRAINT vehicle_photos_slot_check;
ALTER TABLE vehicle_photos ADD CONSTRAINT vehicle_photos_slot_check
  CHECK (slot IN ('front','rear','left','right','interior_front','odometer'));
```

Pas de data à migrer (table vide en dev, pas de prod).

### 6.2 Code updates

- `apps/api/src/vehicles/dto/vehicle-photo.dto.ts` : `@IsEnum(['front','rear','left','right','interior_front','odometer'])`
- `apps/api/src/vehicles/dto/add-photo.dto.ts` : idem
- `apps/api/src/vehicles/vehicles.service.ts` : `REQUIRED_SLOTS = ['front','rear','left','right','interior_front','odometer'] as const`
- `apps/api/test/vehicles.e2e-spec.ts` : test fixture `sixPhotosFor(uid)` utilise `odometer`
- `apps/api/src/vehicles/photos.service.spec.ts` + `vehicles.service.spec.ts` : idem
- `apps/admin/app/vehicles/[id]/components/VehicleDetailView.tsx` : `SLOT_LABEL.odometer = 'Compteur'` (remove `interior_rear`), update `SLOTS` array
- Schéma Drizzle `packages/db/src/schema/vehicles.ts` : pas de changement (le check est en SQL pas en TS)

**Verify post-patch** : 44 unit + 21 e2e doivent rester verts.

## 7. Dépendances Flutter à ajouter

```yaml
dependencies:
  table_calendar: ^3.1.2          # Sprint 2B step 6 calendar
  flutter_svg: ^2.0.10+1           # Sprint 2B step 4 SVG overlays (vérifier si déjà là)
```

`hive`, `hive_flutter`, `image_picker`, `image_cropper`, `dio` déjà installés (Sprint 1 KYC + Sprint 1.5).

**Vérification compat Xcode 15** : si `table_calendar 3.1.2` ou `flutter_svg 2.0.10+1` posent problème, pin une version antérieure dans `dependency_overrides` (cf. `memory/env-xcode15.md`).

**SVG overlays** : 6 fichiers à créer dans `apps/mobile/assets/overlays/`. Style : trait blanc 1.5-2px, dashed, silhouette générique correspondant à la zone à photographier. Sources possibles : redessiner manuellement, adapter depuis Iconify (libre de droits) ou Heroicons.

`pubspec.yaml` doit déclarer `flutter > assets: - assets/overlays/`.

## 8. Tests

### 8.1 Mobile widget tests (5)

- `listing_intro_screen_test.dart` : render empty draft → 1 bouton "Démarrer" ; render avec draft → 2 boutons "Reprendre"/"Recommencer"
- `listing_step1_basics_screen_test.dart` : "Continuer" disabled si champ vide → enabled quand tous remplis ; year < 1990 → erreur ; tap "Continuer" → `controller.updateBasics(...)` called
- `listing_step5_pricing_screen_test.dart` : switch chauffeur OFF → driverPrice field masqué ; switch ON → revealed + obligatoire
- `listing_step6_availability_screen_test.dart` : tap sur date future = ajoute à `blockedDates` ; tap re-déclic = retire ; jour passé = non-cliquable
- `my_listings_screen_test.dart` : render empty → "+ Ajouter une voiture" centré ; render 3 vehicles (1 pending, 1 approved, 1 rejected) → 3 cards avec bons badges + rejet affiche raison

### 8.2 Hive adapter test (1)

- `listing_draft_test.dart` : write tous les fields populés + read → comparer équivalence. Round-trip avec fields null + listes vides. Update + re-read.

### 8.3 Controller test (1)

- `listing_draft_controller_test.dart` : hydrate() vide → state null ; updateBasics → next.currentStep = 'specs' ; addPhoto → photoUrls map updated ; clear() → state = null + box vidée

### 8.4 Integration test happy path (1)

- `integration_test/listing_wizard_test.dart` : start fresh → fill step 1-3 (text fields via `tester.enterText`) → mock photo capture (image_picker + image_cropper + Cloudinary uploader) → step 5 pricing → step 6 calendar tap → review → submit (mock POST /vehicles success) → pending screen visible

### 8.5 Pas testés en 2B
- Caméra réelle (besoin device)
- table_calendar interaction profonde (testé manuel)
- Polling 30s (testable mais ajout d'asyncrons complexes ; couvert par integration test mocké)

## 9. Risques et mitigations

| Risque | Mitigation |
|---|---|
| Plugin `table_calendar` casse compat Xcode 15 | Pin version antérieure dans `dependency_overrides`, pattern `memory/env-xcode15.md` |
| 6 SVG overlays à dessiner = blocage si pas de designer | Demarrer avec un overlay générique "cadre dashé" partagé entre les 6 slots ; améliorer slot-par-slot dans le sprint. Plan inclut une tâche "sourcer/dessiner SVG" séparée |
| Hive `listing_draft` typeId=1 collision avec autre future entity | Doc à mettre à jour : `kyc=0, listing=1` (la mémoire projet à enrichir) |
| Upload de 6 photos × ~3 Mo sur 3G AOF (~18 Mo) | Compression à 80% qualité dans `image_cropper` ; affichage progress bar par photo ; permettre retake si une fail. Pas de batch upload — chaque slot upload immédiatement après crop |
| Patch DB 0003 casse Sprint 2A tests | Migration additive + tests Sprint 2A modifiés en même PR. Sprint 2B doit faire passer 44+21 tests Sprint 2A en plus de ses propres tests |
| `_skipKyc` flag dev ne couvre pas le mobile listing access | Le KycApprovedGuard backend gère le bypass dev — mais le router mobile a son propre check (cohérence avec le tab "Mes annonces" déjà role-aware). Réutilise le même flag `SKIP_KYC` côté dart-define |
| Polling 30s pending coûte en data mobile AOF | OK pour MVP. Sprint 4+ migrera vers WebSocket ou FCM push proper |

## 10. Definition of Done

- [ ] Migration `0003_vehicle_photos_odometer.sql` appliquée, Sprint 2A tests (44 unit + 21 e2e) toujours verts
- [ ] Hive box `listing_draft` typeId=1 + adapter manuel testé round-trip
- [ ] `ListingDraftController` avec hydrate / updateXxx / clear, 6+ tests unit
- [ ] 9 écrans wizard fonctionnels : intro / 6 steps / review / pending
- [ ] Capture séquentielle full-screen avec 6 SVG overlays
- [ ] `table_calendar` step 6 fonctionne sur iOS sim
- [ ] `MyListingsScreen` réelle : empty + 3 statuts visuels
- [ ] `currentUserVehiclesProvider` polling 30s sur `/listing/pending`
- [ ] Soumission end-to-end : wizard → POST /vehicles + 6 photos → admin Next.js voit l'annonce
- [ ] Tests mobile (5 widget + 1 hive + 1 controller + 1 integration) passent
- [ ] Sprint 1.5 tests (23 mobile) + Sprint 2A tests (44 + 21) restent verts
- [ ] Manuel : 1 annonce créée end-to-end sur iOS sim + approuvée via admin localhost → MyListings affiche "Publiée"
- [ ] Doc memory enrichie : Hive typeIds (`kyc=0, listing=1`)

## 11. Hors-scope explicites

- Recherche / fiche véhicule côté guest → Sprint 3
- Réservation + paiement KKiaPay → Sprint 4
- Édition d'une annonce déjà publiée → Sprint 5+
- Re-soumission automatique post-rejet (l'user devra delete + recreate) → Sprint 5+
- Demi-journées AM/PM dans le calendrier → Sprint 5+
- Tarification dynamique IA (Mistral Nemo) → Sprint 8
- E2E inter-apps via Playwright → Sprint 5+
- Détails véhicule au tap card MyListings → Sprint 5+
- Suppression d'une annonce → Sprint 5+

## 12. Dépendances Sprint 1.5 + Sprint 2A

Sprint 2B s'appuie sur :
- **Sprint 1.5** : pattern wizard state-driven router, HomeShell tab MyListings, CloudinaryUploader dans `core/cloudinary/`, `currentUserProvider`
- **Sprint 2A** : `POST /vehicles` avec photos[] dans body, `/users/me/vehicle-photo/upload-signature`, `GET /users/me/vehicles`, KycApprovedGuard dev bypass, notifications fonctionnelles

Si l'un de ces deux sprints casse, Sprint 2B ne peut pas marcher. Smoke test recommandé avant de démarrer l'implémentation.

---

*Spec rédigé après brainstorming visuel · 2026-05-25 · à valider avant transition vers `writing-plans`.*
