# Refonte visuelle de l'app mobile — design system `test.html`

> Spec · 2026-06-20 · branche `feat/sprint-2-B-mobile`
> Périmètre : **app mobile Flutter uniquement** (`apps/mobile`)

## 1. Contexte & objectif

La racine du repo contient `test.html` — 15 maquettes HTML/Tailwind concaténées qui définissent un **nouveau design system carPool**, cohérent sur toutes les maquettes. L'app mobile actuelle utilise une palette « Earth » (cocoa/cream/terracotta) qui ne correspond plus à cette direction.

**Objectif** : refondre l'app mobile pour qu'elle soit visuellement **identique aux maquettes mobiles de `test.html`**, en construisant **d'abord** une fondation de tokens + composants réutilisables, **puis** en assemblant les écrans à partir de ces composants.

Décisions de cadrage validées :
- **Remplacement total** de la palette « Earth » par le nouveau design system. Tous les écrans basculent.
- **6 écrans mobiles** refondus en une seule refonte.
- Approche **theme-first + bibliothèque de composants `cp_*`** (composants d'abord, intégration ensuite).

## 2. Design system (source de vérité : `test.html`)

Identique sur les 15 maquettes (vérifié : `primary: #012d1d` et fonts Bricolage/Hanken/JetBrains sur tous les blocs `tailwind-config`).

### Couleurs (Material 3, ~45 tokens)
Palette clé (clair) :
- `primary #012d1d` · `on-primary #ffffff` · `primary-container #1b4332` · `on-primary-container #86af99` · `primary-fixed #c1ecd4` · `primary-fixed-dim #a5d0b9` · `on-primary-fixed #002114` · `on-primary-fixed-variant #274e3d`
- `secondary #645d55` · `secondary-container #ebe1d6` · `on-secondary-container #6a635b` · `secondary-fixed #ebe1d6`
- `tertiary #55000b` · `tertiary-container #77131c` · `on-tertiary-container #ff807f` · `tertiary-fixed #ffdad8` · `tertiary-fixed-dim #ffb3b0`
- `error #ba1a1a` · `error-container #ffdad6` · `on-error #ffffff` · `on-error-container #93000a`
- `background #fbf8ff` · `surface #fbf8ff` · `on-surface #181a2e` · `on-background #181a2e`
- `surface-container-lowest #ffffff` · `surface-container-low #f4f2ff` · `surface-container #edecff` · `surface-container-high #e6e6ff` · `surface-container-highest #e0e0fc` · `surface-dim #d7d8f4` · `surface-bright #fbf8ff`
- `surface-variant #e0e0fc` · `on-surface-variant #414844`
- `outline #717973` · `outline-variant #c1c8c2`
- `inverse-surface #2d2f44` · `inverse-on-surface #f1efff` · `inverse-primary #a5d0b9` · `surface-tint #3f6653`

La liste exacte et complète est lue depuis le bloc `tailwind-config` de `test.html` (ex. L17-65). Le mode sombre (`darkMode: class`) existe dans les maquettes mais est **hors-scope** de cette refonte (clair uniquement).

### Typographie
- **Bricolage Grotesque** → headlines : `headline-xl` 40/48 w800 ls -0.02em · `headline-lg` 32/38 w700 ls -0.01em · `headline-lg-mobile` 26/32 w700 · `headline-md` 24/30 w600
- **Hanken Grotesk** (remplace Inter) → corps : `body-lg` 18/28 w400 · `body-md` 16/24 w400 · `body-sm` 14/20 w400
- **JetBrains Mono** → labels/prix : `label-md` 12/16 w500 ls 0.05em · `label-sm` 10/14 w500
- Fournies via `google_fonts` (runtime, déjà en dépendance). `hankenGrotesk`, `bricolageGrotesque`, `jetBrainsMono` sont tous disponibles dans le package — pas de bundling d'assets.

### Espacement & rayons
- Spacing : `base 8` · `inlineGap 12` · `stackGap 16` · `containerMargin 20` · `sectionPadding 32`.
- Radius : `default 0.5rem (8px)` · `lg 8px` · `xl 12px` · `full 9999px`.

### Iconographie
- **Material Symbols Outlined** (icon font), variation `FILL 0..1` selon l'état actif/inactif.

## 3. Architecture

Conserve la structure existante (`core/`, `features/`, `shared/`). Aucune dépendance ni couche data/domain n'est modifiée — refonte **présentation uniquement**.

### 3.1 `core/theme/` (réécrit)
- `colors.dart` — tous les tokens M3 ci-dessus, nommés sémantiquement (`CpColors.primary`, `CpColors.surfaceContainer`, …). Remplace les anciens cocoa/cream.
- `typography.dart` — 9 styles nommés alignés sur les tokens test.html ; corps passe d'Inter à **Hanken Grotesk**.
- `spacing.dart` (nouveau) — constantes d'espacement/rayon.
- `app_theme.dart` — `ThemeData` M3 + `ColorScheme` câblés sur ces tokens.

### 3.2 `shared/widgets/cp_*.dart` (bibliothèque — fondation construite et testée AVANT les écrans)
Chaque widget encapsule un pattern récurrent de `test.html`, paramétrable, sans logique métier :
- `CpScaffold` + `CpTopAppBar` — header fixe (menu, wordmark `carPool`, avatar), suppressible sur écrans transactionnels (auth/KYC).
- `CpBottomNav` — Search / Trips / Inbox / Profile ; état actif en `tertiary` + icône `FILL 1`.
- `CpCard` — surface `surface-container-lowest`, bordure `outline-variant`, radius `lg` ; variante `dashed` (demandes en attente).
- `CpButton` — variantes `primary` / `tertiaryContainer` / `outline` / `text` ; hauteur standard 64 ; icône optionnelle + label ; feedback `active:scale` (AnimatedScale).
- `CpIconButton` — bouton circulaire (accept/reject, h 40).
- `CpChip` / `CpBadge` — pilule `label-md` mono uppercase (ex. « 1 ACTIF »).
- `CpStatCard` — label mono + montant `headline-xl` + icône décorative de fond à faible opacité.
- `CpListRow` — vignette/avatar + titre + sous-ligne (+ point pulsant état) + trailing.
- `CpProgressBar` — barre de progression (trajet, stepper).
- `CpBanner` — bannière `primary-container` (ex. « Hôte Vérifié ») + chevron.
- `CpTextField` — champ M3 style `forms` (téléphone, OTP).
- `CpStepper` — stepper de progression KYC.
- `CpRating` — note étoiles (réutilise l'existant, restylé).
- `cp_icons.dart` / helper — Material Symbols Outlined (nom + fill).

Les widgets existants (`cp_card`, `cp_header`, `cp_rating`, `cp_status_chip`, `cp_car_illustration`) sont **restylés ou remplacés** par cette nouvelle API ; tout call-site existant est migré.

### 3.3 `features/*/presentation/` (écrans — assemblage pur des `cp_*`)

| Écran | Feature | Source `test.html` (ligne `<title>`) | Version retenue |
|---|---|---|---|
| Auth / OTP | `auth` | L476 et L1639 | **L1639** (plus récente) — vérifier au moment de l'implémentation |
| KYC onboarding (guest) | `kyc` | L1026 | L1026 (unique) |
| Recherche Dakar | `search` | L1917 et L2639 | **L2639** (plus récente) — à vérifier |
| Fiche véhicule (Dacia Logan) | `listing` (detail) | L4398 et L4724 | **L4724** (plus récente) — à vérifier |
| Tableau de bord Hôte | `home` | L2984 | L2984 (version « standardisée », composants nommés) |
| Suivi de trajet temps réel | `home` ou nouveau sous-dossier | L1290 | L1290 (unique) |

Pour les écrans dupliqués, la version la plus récente/raffinée est retenue ; on confirme par diff visuel au moment de l'implémentation de chaque écran.

## 4. Fidélité visuelle & limites acceptées

- **Adaptation fidèle**, pas pixel-perfect littéral. Cibles : couleurs, typo, espacements, hiérarchie, composants → identiques.
- **Carte** (Suivi trajet, localisation fiche véhicule) : rendue via le widget carte du projet (Google Maps) ou un placeholder stylé fidèle ; les overlays/markers reproduits au plus proche.
- **Ombres « brutalist-shadow »** (`box-shadow: 2px 2px 0 primary`) : reproduites via `BoxShadow` offset, sans flou.
- **Images distantes** (`lh3.googleusercontent.com`) : remplacées par placeholders/`NetworkImage` selon le contexte ; non bloquant pour la fidélité de structure.
- **Mode sombre** : hors-scope (clair uniquement).

## 5. Tests & validation

- Chaque widget `cp_*` : un widget test de rendu minimal (se construit sans erreur, expose ses paramètres clés).
- `flutter analyze` propre sur tout le code touché.
- Validation visuelle écran par écran contre la maquette correspondante de `test.html`.

## 6. Hors-scope

- `packages/design-tokens` (source TS) — **non modifié**. Note de synchronisation laissée en commentaire dans `colors.dart` (l'ancien commentaire « MIRROR of packages/design-tokens » est mis à jour pour pointer vers `test.html` comme nouvelle source de vérité côté mobile).
- Apps `web`, `admin`, `api`.
- Écrans **admin** de `test.html` (file KYC, validation véhicule, validation profil) et **landing web**.
- Toute logique métier / data / domain / providers — inchangée.

## 7. Ordre de livraison

1. **Fondation** : `core/theme` (colors, typography, spacing, app_theme).
2. **Bibliothèque** `cp_*` + widget tests.
3. **Écrans** assemblés un par un (parcours guest d'abord : Auth → Recherche → Fiche → KYC, puis Dashboard Hôte → Suivi trajet), chacun validé contre sa maquette.
