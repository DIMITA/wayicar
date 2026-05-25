# Sprint 1.5 — Onboarding Profile

> Wizard 3 étapes entre OTP validé et accès Home/KYC. Collecte identité, photo, lieu et rôle pour rendre le profil exploitable par la suite (matching, confiance, listing).

**Date** : 2026-05-25
**Sprint** : 1.5 (intercalaire entre Sprint 1 auth/KYC et Sprint 2 listing véhicule)
**Statut** : Design validé, en attente d'écriture de plan

---

## 1. Contexte

Aujourd'hui, dès qu'un user valide son OTP, le router `apps/mobile/lib/core/router/app_router.dart` le pousse sur `ProfileEditScreen` — un écran unique avec 4 champs (prénom, nom, ville hardcodée Cotonou, rôle) et une erreur "Tous les champs obligatoires" qui contredit le DTO API où tous les champs sont optionnels.

Le schéma `users` (`packages/db/src/schema/users.ts`) supporte déjà `firstName, lastName, photoUrl, city, role, locale` mais l'écran n'expose ni la photo, ni un choix de ville flexible. Pas de reprise après fermeture d'app, pas de back, dropdown ville inutilisable hors Cotonou.

Sprint 1.5 refait cet écran en wizard 3 étapes avec persistance par étape, hydratation serveur au redémarrage, et UI engageante pour le rôle.

## 2. Objectifs

- **Profil complet à la sortie du tunnel** : prénom, nom, photo carrée, ville, rôle tous renseignés avant accès à Home.
- **Reprise robuste** : si l'user kill l'app au milieu, il reprend exactement où il était au prochain démarrage.
- **UX engageante** : rôle choisi via cartes tap-to-select (pas un dropdown), photo guidée caméra + galerie + crop, ville auto-suggérée par GPS.
- **Aligné modèle Turo/AOF** : nom complet visible, photo réaliste — la confiance bidirectionnelle est l'asset n°1 (cf. CLAUDE.md §2.12).

Non-objectifs Sprint 1.5 :
- Pas de locale picker (défaut FR, modifiable plus tard via Settings).
- Pas d'édition post-onboarding (Settings = autre sprint).
- Pas de vérification d'identité — c'est le job du KYC (Sprint 1 séparé).

## 3. Décisions de design

| Question | Décision | Pourquoi |
|---|---|---|
| Format | Wizard 3 étapes | Réduit la charge cognitive vs page unique 5 champs. Permet reprise propre. |
| Étape 1 | Prénom + Nom | Identité d'abord, plus naturel. |
| Étape 2 | Photo seule | Donne du poids à la photo, écran qui respire. |
| Étape 3 | Ville + Rôle | Décisions structurantes regroupées en fin. |
| Photo source | Caméra + galerie + crop carré 1:1 | Standard mobile, crop force consistency BDD. |
| Ville | GPS détection + autocomplete Google Places | Best of both — rapide si GPS ok, flexible sinon. |
| Rôle UI | Cartes tap-to-select | Plus engageant qu'un dropdown pour une décision identitaire. |
| Navigation | Back autorisé entre étapes | L'user peut corriger sans tout recommencer. |
| Pas de skip | Tous les champs sont requis | "Profil complet" est la promesse. |
| Reprise | Hydratation depuis `GET /users/me` | Serveur = source de vérité, pas de cache local. |
| Sauvegarde | `PATCH /users/me` après chaque étape | Permet la reprise sans cache local côté mobile. |
| Locale | Défaut `fr` sans demander | Phase 1 = AOF francophone. EN viendra en Sprint 9 (tourisme). |

## 4. Architecture

### 4.1 Côté mobile

**Trois écrans Flutter, un par étape**, chacun monté sur sa propre route GoRouter :

| Route | Widget |
|---|---|
| `/onboarding/profile/identity` | `ProfileStepIdentityScreen` |
| `/onboarding/profile/photo` | `ProfileStepPhotoScreen` |
| `/onboarding/profile/location-role` | `ProfileStepLocationRoleScreen` |

L'écran existant `ProfileEditScreen` est supprimé et la route `Routes.onboardingProfile` remplacée par les trois nouvelles.

**Pas de wrapper PageView** : chaque étape est une route distincte. Avantage : le back natif iOS/Android (swipe ou bouton) marche tout seul, la deep-link reprise est gratuite, le router devient seule autorité de navigation.

**Contrôleur d'état Riverpod** : `ProfileWizardController` n'est utilisé **que pour la donnée transitoire d'une étape** (avant submit). Une fois l'étape envoyée au serveur, on lit l'état depuis `currentUserProvider` qui retourne le `/users/me`.

```dart
final currentUserProvider = FutureProvider<UserMe>((ref) {
  return ref.watch(usersRepositoryProvider).getMe();
});

// Au mount du wizard, le router redirige selon resolveProfileStep(user)
ProfileStep resolveProfileStep(UserMe u) {
  if (u.firstName == null || u.lastName == null) return ProfileStep.identity;
  if (u.photoUrl == null) return ProfileStep.photo;
  if (u.city == null || u.role == null) return ProfileStep.locationRole;
  return ProfileStep.complete;
}
```

**Hydratation des champs** : chaque écran lit `currentUserProvider` au build et pré-remplit ses TextField avec les valeurs déjà setées (cas re-correction). Sur step photo, si `photoUrl` est déjà set, on affiche la photo existante avec un bouton "Changer" — l'user n'est pas forcé de re-uploader.

### 4.2 Côté API

Trois changements :

**1. `UpdateUserDto` — ajout du champ photo** (`apps/api/src/users/dto/update-user.dto.ts`)
```ts
@IsOptional() @IsString() @IsUrl({ require_protocol: true }) photoUrl?: string;
```

**2. `GET /users/me` — ajout du booléen `profileComplete` dérivé**
Calculé côté service au moment du select, exposé dans la réponse. Évite la duplication de logique mobile.
```ts
return { ...userRow, profileComplete: !!(u.firstName && u.lastName && u.photoUrl && u.city && u.role) };
```

**3. Nouveau endpoint `POST /users/me/photo/upload-signature`**
Retourne une signature Cloudinary pour upload direct depuis le mobile :
```json
{
  "signature": "...",
  "timestamp": 1779664674,
  "apiKey": "...",
  "cloudName": "...",
  "folder": "carpool/profile-photos",
  "transformation": "c_fill,g_face,w_400,h_400,f_auto,q_auto"
}
```
Endpoint séparé du `/kyc/upload-signature` existant : les photos de profil sont publiques avec URL stable, les docs KYC sont privés avec signature à l'accès. Mélanger les deux dans un endpoint avec un `purpose` ajoute du couplage sans bénéfice clair.

### 4.3 Router — guard

Le guard du `routerProvider` (`apps/mobile/lib/core/router/app_router.dart`) gagne un nouveau cas dans `AuthAuthenticated` :

```dart
case AuthAuthenticated():
  final userAsync = ref.watch(currentUserProvider);
  return userAsync.when(
    loading: () => Routes.splash,
    error: (_, __) => Routes.splash,
    data: (u) {
      if (!u.profileComplete) {
        final step = resolveProfileStep(u);
        final target = switch (step) {
          ProfileStep.identity => Routes.onboardingProfileIdentity,
          ProfileStep.photo => Routes.onboardingProfilePhoto,
          ProfileStep.locationRole => Routes.onboardingProfileLocationRole,
          ProfileStep.complete => null, // unreachable here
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

Le `_skipKyc` (déjà en place) reste actif pour le dev.

## 5. UX détaillée par étape

### 5.1 Chrome commun

- AppBar : flèche back (sauf étape 1), titre vide, pas d'actions.
- En haut du contenu : indicateur `Étape N sur 3` + barre fine de progression.
- Bouton primary sticky en bas, full-width, désactivé tant que l'étape n'est pas valide.
- Bannière d'erreur réseau inline au-dessus du bouton si PATCH échoue, avec "Réessayer".

### 5.2 Étape 1 — Identité

- Titre : `Comment t'appelles-tu ?`
- Sous-titre : `Ton vrai prénom et nom — c'est ce que verront les autres utilisateurs.`
- Deux TextField : Prénom, Nom (chacun 1-60 char, validation alignée avec API DTO).
- "Continuer" → `PATCH /users/me {firstName, lastName}` → invalidate `currentUserProvider` → router push vers étape 2.

### 5.3 Étape 2 — Photo

- Titre : `Ajoute ta photo`
- Sous-titre : `Une vraie photo rassure tes futurs locataires et hôtes.`
- Avatar circulaire 200×200 au centre, vide avec icône caméra overlay bas-droit. Si `photoUrl` déjà set côté serveur, affiche la photo existante.
- Tap sur l'avatar → bottom sheet iOS-style :
  - `📷 Prendre une photo`
  - `🖼️ Choisir depuis la galerie`
- Après sélection → `image_cropper` ouvre en aspect ratio 1:1 forcé (carré non modifiable).
- Après crop → demande de signature à `POST /users/me/photo/upload-signature` → upload Cloudinary direct → URL résultat envoyée via `PATCH /users/me {photoUrl}`. Spinner sur l'avatar pendant tout le processus.
- En cas d'erreur upload : icône erreur + bouton "Réessayer" sur l'avatar.
- "Continuer" actif uniquement quand `photoUrl` est setée côté serveur.

### 5.4 Étape 3 — Lieu + Rôle

- Titre : `Où es-tu et que cherches-tu ?`

**Bloc Ville** :
- Au mount, demande la permission GPS (popup natif iOS/Android).
- Si accordée → reverse geocoding via Google Geocoding API → carte sélectionnable `📍 Ville détectée : Cotonou — Confirmer ?`
- Sinon (refus, GPS off, échec geocoding) → la carte n'apparaît pas, seul l'autocomplete reste.
- TextField avec autocomplete Google Places restreint aux pays AOF (`SN, CI, BJ, TG, GH, BF, ML, NE`).
- Si Google Places ne retourne rien : "Pas de suggestion — utiliser le texte tel quel" autorisé.

**Bloc Rôle** : trois cartes empilées verticalement, tap-to-select (border accent + check icon sur la sélectionnée) :
- 🚗 `Je veux louer` — `Trouver une voiture pour mes déplacements`
- 🔑 `Je propose ma voiture` — `Mettre ma voiture en location quand je ne l'utilise pas`
- 🔄 `Les deux` — `Louer et proposer ma voiture`

"Terminer" → `PATCH /users/me {city, role}` → invalidate `currentUserProvider` → guard router détecte `profileComplete=true` → Home (si `SKIP_KYC=true`) ou `/onboarding/kyc/intro`.

## 6. State machine de reprise

```
[App ouverte, AuthAuthenticated, profileComplete=false]
        │
        ▼
GET /users/me  ── erreur réseau ──► Splash + Retry
        │
        ▼ ok
resolveProfileStep(user)
        │
        ├─ identity        ──► /onboarding/profile/identity
        ├─ photo           ──► /onboarding/profile/photo
        ├─ locationRole    ──► /onboarding/profile/location-role
        └─ complete        ──► profileComplete=true → guard redirige Home/KycIntro
```

**Cas de bord traités** :
- User remplit étape 1, ferme app → reprise étape 2, rien à hydrater.
- Upload photo réussi mais PATCH échoue → `photoUrl` toujours null serveur → reprise étape 2, doit refaire.
- User navigue manuellement vers `/onboarding/profile/photo` sans avoir fait étape 1 → guard détecte step réel = identity → redirection automatique vers `/onboarding/profile/identity`.

## 7. Dépendances

### 7.1 Mobile (`apps/mobile/pubspec.yaml`)

```yaml
dependencies:
  image_cropper: ^8.0.2
  geolocator: ^13.0.1
  google_places_flutter: ^2.0.8
```

**Vérification compat Xcode 15** : ces trois plugins en versions citées compilent sur Swift 5.9 / iOS 17 SDK (testé en mai 2026). Si un plugin échoue sur le build iOS comme Firebase l'a fait, on pin une version antérieure dans `dependency_overrides` (cf. [`memory/env-xcode15.md`](../../../.claude/projects/-Users-wilfriedhouedanou-Documents-projects-carPool/memory/env-xcode15.md)).

### 7.2 iOS `Info.plist`

À ajouter dans `apps/mobile/ios/Runner/Info.plist` :
```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>carPool utilise ta position pour suggérer ta ville.</string>
```
Vérifier que `NSCameraUsageDescription` et `NSPhotoLibraryUsageDescription` sont déjà présents (le KYC les a posés sprint 1).

### 7.3 Android `AndroidManifest.xml`

À ajouter dans `apps/mobile/android/app/src/main/AndroidManifest.xml` :
```xml
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```
Permissions caméra/galerie déjà présentes.

### 7.4 Clés Google Cloud

Une seule clé Google Cloud Platform avec Places API et Geocoding API activées. Restrictions à appliquer côté GCP Console :
- iOS app restriction sur bundle id `app.carpool.carpoolMobile`
- Android app restriction sur package name + SHA-1 fingerprint
- API restriction limitée à Places API + Geocoding API uniquement

Ajout au build mobile :
```bash
flutter run --dart-define=GOOGLE_PLACES_API_KEY=AIzaSy...
```

Pas de stockage côté API NestJS — la clé est mobile-only.

### 7.5 Cloudinary

Folder dédié : `carpool/profile-photos/`. Transformations auto-appliquées au moment de l'upload via la signature : `c_fill,g_face,w_400,h_400,f_auto,q_auto`. Le `g_face` (gravity face) corrige automatiquement un mauvais crop client en zoomant sur le visage si détecté.

Pas de signature d'accès — l'URL résultat est publique, comme un avatar Twitter. Distincte du flow KYC où les docs sont privés signés.

## 8. Stratégie de test

### 8.1 Tests unitaires (Dart)
- `resolveProfileStep` : 6 cas exhaustifs (tous nulls, identity partial, identity complete, photo done, locationRole done, all done). TDD red-green-refactor strict ici (cf. `superpowers:test-driven-development`).

### 8.2 Tests unitaires (TypeScript)
- `UsersController#update` : 2 cas ajoutés à la suite jest existante (photoUrl invalide → 400, photoUrl valide → 200).
- `UsersService#findById` : vérifier que `profileComplete` est bien dérivé selon les 6 combinaisons des 5 champs.

### 8.3 Tests widget (Dart, un par étape)
- `ProfileStepIdentityScreen` : bouton désactivé champs vides → activé remplis → tap déclenche le bon callback avec les bonnes valeurs. Mock `profileRepositoryProvider`.
- `ProfileStepPhotoScreen` : avatar vide → mock upload → photo affichée → bouton actif. Cas erreur upload → message + retry visible.
- `ProfileStepLocationRoleScreen` : GPS mocké refusé → seul autocomplete visible. GPS accepté → carte ville affichée. Sélection rôle change l'état visuel.

### 8.4 Test d'intégration (Dart, un scénario heureux)
- `flutter test integration_test/profile_wizard_test.dart` : auth fake → étape 1 → étape 2 (image_picker + image_cropper mockés) → étape 3 (geolocator mocké) → arrivée Home. Backend mocké via Dio interceptor.

### 8.5 Checklist QA manuelle
- Permission GPS refusée puis accordée plus tard
- Kill app entre chaque étape, vérifier la reprise correcte
- Réseau coupé pendant PATCH → bannière + retry visible
- Photo trop grosse (> 5MB) : Cloudinary refuse, message lisible côté app
- Photo bizarre (paysage très allongé) : crop carré 1:1 forcé bien appliqué
- Pays hors AOF dans Google Places : pas de suggestion, texte libre accepté

**Coverage cible** : pas de seuil chiffré strict. `resolveProfileStep` et le guard du router doivent être à 100% (logique critique pour ne pas perdre l'user dans le tunnel).

## 9. Risques et mitigations

| Risque | Mitigation |
|---|---|
| Permission GPS refusée → bloque la suggestion ville | Fallback silencieux sur l'autocomplete texte uniquement |
| Google Places quota dépassé ou erreur API | Autoriser le submit du texte brut tel quel ; alerte log côté monitoring |
| Photo upload échoue sur 3G AOF | Retry inline + signature à TTL court (5 min) pour pouvoir relancer proprement |
| Plugin `image_cropper` casse Xcode 15 | Pin via `dependency_overrides` (pattern déjà documenté dans [`env-xcode15`](../../../.claude/projects/-Users-wilfriedhouedanou-Documents-projects-carPool/memory/env-xcode15.md)) |
| User ferme l'app après crop mais avant PATCH | Photo Cloudinary orpheline — accepté, Cloudinary nettoie les uploads non référencés via lifecycle |
| Clé Google API leak via APK décompilé | Restrictions iOS bundle id + Android signing fingerprint + API restriction côté GCP |

## 10. Hors-scope explicites

- **Édition post-onboarding** : la modification du profil depuis Settings est un autre sprint.
- **Locale picker** : défaut FR en Sprint 1.5, EN viendra en Sprint 9 (tourisme).
- **Multiple photos** : une seule photo de profil, pas une galerie.
- **Validation manuelle de la photo** : pas de modération côté admin (la modération c'est le KYC).
- **Pré-remplissage à partir de Google/Facebook OAuth** : phase 1 = phone-first seul.

## 11. Dépendances avec les autres sprints

- **Sprint 1 (auth+KYC)** : doit être commité — fournit l'auth JWT et la route `/users/me`.
- **Sprint 2 (listing véhicule)** : peut commencer en parallèle, lit `photoUrl` pour afficher le host dans la fiche véhicule. Pas de blocage tant que le schéma `photoUrl` est stable.
- **Settings (post-MVP)** : devra réutiliser une partie des composants (sélecteur ville, picker photo).
