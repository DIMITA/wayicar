# Mobile Redesign — `test.html` Design System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refondre l'app mobile Flutter pour qu'elle reproduise fidèlement le design system des maquettes `test.html`, en construisant d'abord les tokens de thème et une bibliothèque de composants `cp_*` réutilisables, puis en assemblant les 6 écrans mobiles.

**Architecture:** Refonte **présentation uniquement** — aucune couche data/domain/provider modifiée. On réécrit `core/theme/` (tokens M3 exacts de `test.html`), on construit une bibliothèque de widgets `shared/widgets/cp_*.dart` qui encapsulent chaque pattern visuel, puis chaque écran assemble ces widgets. La compatibilité de compilation est préservée via des alias dépréciés sur les anciens noms de couleurs.

**Tech Stack:** Flutter (Dart SDK >=3.6.0), `google_fonts ^6.2.1` (Bricolage Grotesque / Hanken Grotesk / JetBrains Mono), `go_router ^14.6.2`, `flutter_riverpod ^2.6.1`, icônes Flutter `Icons` (Material) intégrées.

## Global Constraints

- **Source de vérité visuelle :** `/Users/wilfriedhouedanou/Documents/projects/carPool/test.html` (15 maquettes concaténées). Les valeurs de couleur/typo/espacement sont copiées verbatim depuis ses blocs `tailwind-config`.
- **Mode clair uniquement.** Le `darkMode: class` des maquettes est hors-scope.
- **Périmètre = `apps/mobile` uniquement.** Ne pas toucher `packages/design-tokens`, `apps/web`, `apps/admin`, `apps/api`.
- **Pas de nouvelle dépendance** : icônes via `Icons` Flutter intégrées, fonts via `google_fonts` (déjà présent).
- **Aucune logique métier modifiée** : data/domain/providers/router inchangés ; on remplace seulement le contenu des `build()` de présentation et le thème.
- **`flutter analyze` doit rester propre** après chaque tâche.
- **Commandes exécutées depuis** `/Users/wilfriedhouedanou/Documents/projects/carPool/apps/mobile`.
- **Police de corps : Hanken Grotesk** (remplace Inter). Headlines : Bricolage Grotesque. Labels/prix : JetBrains Mono.
- **Couleur primaire `#012d1d`, surface/background `#fbf8ff`.**

---

## File Structure

**Réécrits (`core/theme/`)**
- `lib/core/theme/colors.dart` — tokens M3 + alias dépréciés.
- `lib/core/theme/spacing.dart` *(nouveau)* — espacements, rayons, ombres.
- `lib/core/theme/typography.dart` — 9 styles nommés (Hanken/Bricolage/JetBrains).
- `lib/core/theme/app_theme.dart` — `ThemeData` M3 câblé.

**Bibliothèque (`shared/widgets/`)**
- `cp_card.dart` *(réécrit)* — surface + variante dashed.
- `cp_button.dart` *(nouveau)* — `CpButton` + `CpIconButton`.
- `cp_chip.dart` *(nouveau)* — `CpChip` / `CpBadge`.
- `cp_stat_card.dart` *(nouveau)* — `CpStatCard`.
- `cp_list_row.dart` *(nouveau)* — `CpListRow`.
- `cp_progress_bar.dart` *(nouveau)* — `CpProgressBar`.
- `cp_banner.dart` *(nouveau)* — `CpBanner`.
- `cp_text_field.dart` *(nouveau)* — `CpTextField`.
- `cp_stepper.dart` *(nouveau)* — `CpStepper`.
- `cp_top_app_bar.dart` *(nouveau)* — `CpTopAppBar`.
- `cp_bottom_nav.dart` *(nouveau)* — `CpBottomNav` + `CpNavItem`.
- `cp_header.dart`, `cp_status_chip.dart`, `cp_rating.dart`, `cp_car_illustration.dart` *(restylés / conservés)*.

**Écrans (`features/*/presentation/`)** — voir tâches 14-19.

**Tests** : `test/shared/widgets/<widget>_test.dart` (un par widget), `test/core/theme/*_test.dart`.

> **Note préalable :** vérifier le nom de package Dart dans `pubspec.yaml` (`name:`). Ce plan suppose `carpool_mobile`. Si différent, ajuster tous les imports `package:carpool_mobile/...` des tests en conséquence.

---

## PHASE 1 — Fondation (thème)

### Task 1: Tokens de couleur (`colors.dart`)

**Files:**
- Modify (rewrite): `lib/core/theme/colors.dart`
- Test: `test/core/theme/colors_test.dart`

**Interfaces:**
- Produces: classe `CpColors` exposant des `static const Color` pour chaque token M3 ci-dessous, **plus** des alias dépréciés (`cocoa`, `cream`, `terra`, `ochre`, `mustard`, `sage`, `paper`, `ink`, `ok`, `warn`, `bad`, `cocoa2`, `cocoa3`, `cream2`, `cream3`, `sage2`, `terraDeep`) pointant vers le token le plus proche.

- [ ] **Step 1: Write the failing test**

`test/core/theme/colors_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/core/theme/colors.dart';

void main() {
  test('M3 primary tokens match test.html', () {
    expect(CpColors.primary, const Color(0xFF012D1D));
    expect(CpColors.surface, const Color(0xFFFBF8FF));
    expect(CpColors.surfaceContainer, const Color(0xFFEDECFF));
    expect(CpColors.outlineVariant, const Color(0xFFC1C8C2));
    expect(CpColors.tertiaryContainer, const Color(0xFF77131C));
    expect(CpColors.error, const Color(0xFFBA1A1A));
  });

  test('deprecated aliases remap to new palette (build-compat)', () {
    expect(CpColors.cocoa, CpColors.primary);
    expect(CpColors.paper, CpColors.surface);
    expect(CpColors.cream, CpColors.surfaceContainerLowest);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/core/theme/colors_test.dart`
Expected: FAIL (`CpColors.primary` n'existe pas — l'ancienne classe n'a que cocoa/cream/…).

- [ ] **Step 3: Write minimal implementation**

`lib/core/theme/colors.dart` (remplacer tout le contenu) :
```dart
// Source de vérité : test.html (blocs tailwind-config, ex. L17-65).
// Material 3 — mode clair. Anciennement mirror de packages/design-tokens.
import 'package:flutter/material.dart';

class CpColors {
  // ── Primary ─────────────────────────────────────────────
  static const primary                 = Color(0xFF012D1D);
  static const onPrimary               = Color(0xFFFFFFFF);
  static const primaryContainer        = Color(0xFF1B4332);
  static const onPrimaryContainer      = Color(0xFF86AF99);
  static const primaryFixed            = Color(0xFFC1ECD4);
  static const primaryFixedDim         = Color(0xFFA5D0B9);
  static const onPrimaryFixed          = Color(0xFF002114);
  static const onPrimaryFixedVariant   = Color(0xFF274E3D);

  // ── Secondary ───────────────────────────────────────────
  static const secondary               = Color(0xFF645D55);
  static const onSecondary             = Color(0xFFFFFFFF);
  static const secondaryContainer      = Color(0xFFEBE1D6);
  static const onSecondaryContainer    = Color(0xFF6A635B);
  static const secondaryFixed          = Color(0xFFEBE1D6);
  static const secondaryFixedDim       = Color(0xFFCEC5BB);
  static const onSecondaryFixed        = Color(0xFF1F1B14);
  static const onSecondaryFixedVariant = Color(0xFF4C463E);

  // ── Tertiary ────────────────────────────────────────────
  static const tertiary                = Color(0xFF55000B);
  static const onTertiary              = Color(0xFFFFFFFF);
  static const tertiaryContainer       = Color(0xFF77131C);
  static const onTertiaryContainer     = Color(0xFFFF807F);
  static const tertiaryFixed           = Color(0xFFFFDAD8);
  static const tertiaryFixedDim        = Color(0xFFFFB3B0);
  static const onTertiaryFixed         = Color(0xFF410007);
  static const onTertiaryFixedVariant  = Color(0xFF861F25);

  // ── Error ───────────────────────────────────────────────
  static const error                   = Color(0xFFBA1A1A);
  static const onError                 = Color(0xFFFFFFFF);
  static const errorContainer          = Color(0xFFFFDAD6);
  static const onErrorContainer        = Color(0xFF93000A);

  // ── Surface / background ────────────────────────────────
  static const background              = Color(0xFFFBF8FF);
  static const onBackground            = Color(0xFF181A2E);
  static const surface                 = Color(0xFFFBF8FF);
  static const onSurface               = Color(0xFF181A2E);
  static const surfaceContainerLowest  = Color(0xFFFFFFFF);
  static const surfaceContainerLow     = Color(0xFFF4F2FF);
  static const surfaceContainer        = Color(0xFFEDECFF);
  static const surfaceContainerHigh    = Color(0xFFE6E6FF);
  static const surfaceContainerHighest = Color(0xFFE0E0FC);
  static const surfaceDim              = Color(0xFFD7D8F4);
  static const surfaceBright           = Color(0xFFFBF8FF);
  static const surfaceVariant          = Color(0xFFE0E0FC);
  static const onSurfaceVariant        = Color(0xFF414844);

  // ── Outline / inverse / tint ────────────────────────────
  static const outline                 = Color(0xFF717973);
  static const outlineVariant          = Color(0xFFC1C8C2);
  static const inverseSurface          = Color(0xFF2D2F44);
  static const inverseOnSurface        = Color(0xFFF1EFFF);
  static const inversePrimary          = Color(0xFFA5D0B9);
  static const surfaceTint             = Color(0xFF3F6653);

  // ── Alias dépréciés (compat build — à retirer une fois
  //    tous les écrans migrés). Remappent vers la palette M3.
  @Deprecated('use primary')                 static const cocoa     = primary;
  @Deprecated('use primaryContainer')        static const cocoa2    = primaryContainer;
  @Deprecated('use onPrimaryFixedVariant')   static const cocoa3    = onPrimaryFixedVariant;
  @Deprecated('use surfaceContainerLowest')  static const cream     = surfaceContainerLowest;
  @Deprecated('use surfaceContainer')        static const cream2    = surfaceContainer;
  @Deprecated('use surfaceContainerHighest') static const cream3    = surfaceContainerHighest;
  @Deprecated('use surface')                 static const paper     = surface;
  @Deprecated('use tertiaryContainer')       static const terra     = tertiaryContainer;
  @Deprecated('use tertiary')                static const terraDeep = tertiary;
  @Deprecated('use secondary')               static const ochre     = secondary;
  @Deprecated('use secondary')               static const mustard   = secondary;
  @Deprecated('use primary')                 static const sage      = primary;
  @Deprecated('use primaryContainer')        static const sage2     = primaryContainer;
  @Deprecated('use onSurface')               static const ink       = onSurface;
  @Deprecated('use primary')                 static const ok        = primary;
  @Deprecated('use secondary')               static const warn      = secondary;
  @Deprecated('use error')                   static const bad       = error;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/core/theme/colors_test.dart`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/core/theme/colors.dart test/core/theme/colors_test.dart
git commit -m "feat(mobile): M3 color tokens from test.html + compat aliases"
```

---

### Task 2: Tokens d'espacement, rayon, ombre (`spacing.dart`)

**Files:**
- Create: `lib/core/theme/spacing.dart`
- Test: `test/core/theme/spacing_test.dart`

**Interfaces:**
- Consumes: `CpColors` (Task 1).
- Produces: classe `CpSpacing` (`base=8, inlineGap=12, stackGap=16, containerMargin=20, sectionPadding=32`), classe `CpRadius` (`sm=8, lg=8, xl=12, full=999`), classe `CpShadows` (`brutalist` → `List<BoxShadow>`).

- [ ] **Step 1: Write the failing test**

`test/core/theme/spacing_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/core/theme/spacing.dart';

void main() {
  test('spacing scale matches test.html tokens', () {
    expect(CpSpacing.base, 8);
    expect(CpSpacing.inlineGap, 12);
    expect(CpSpacing.stackGap, 16);
    expect(CpSpacing.containerMargin, 20);
    expect(CpSpacing.sectionPadding, 32);
  });

  test('brutalist shadow is a sharp offset (no blur)', () {
    expect(CpShadows.brutalist.first.blurRadius, 0);
    expect(CpShadows.brutalist.first.offset, const Offset(2, 2));
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/core/theme/spacing_test.dart`
Expected: FAIL (`CpSpacing` introuvable).

- [ ] **Step 3: Write minimal implementation**

`lib/core/theme/spacing.dart`:
```dart
import 'package:flutter/material.dart';
import 'colors.dart';

class CpSpacing {
  static const double base = 8;
  static const double inlineGap = 12;
  static const double stackGap = 16;
  static const double containerMargin = 20;
  static const double sectionPadding = 32;
}

class CpRadius {
  static const double sm = 8;
  static const double lg = 8;
  static const double xl = 12;
  static const double full = 999;
}

class CpShadows {
  /// box-shadow: 2px 2px 0 0 primary — esthétique "brutalist" des maquettes.
  static const List<BoxShadow> brutalist = [
    BoxShadow(color: CpColors.primary, offset: Offset(2, 2), blurRadius: 0),
  ];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/core/theme/spacing_test.dart`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/core/theme/spacing.dart test/core/theme/spacing_test.dart
git commit -m "feat(mobile): spacing/radius/shadow tokens from test.html"
```

---

### Task 3: Typographie (`typography.dart`)

**Files:**
- Modify (rewrite): `lib/core/theme/typography.dart`
- Test: `test/core/theme/typography_test.dart`

**Interfaces:**
- Produces: classe `CpTypography` avec méthodes statiques retournant `TextStyle` : `headlineXl()`, `headlineLg()`, `headlineLgMobile()`, `headlineMd()`, `bodyLg()`, `bodyMd()`, `bodySm()`, `labelMd()`, `labelSm()`. **Conserve aussi** les anciens noms (`display1, display2, h1, h2, title, body, small, caption, subtitle, specLabel, mono, monoPrice, monoSmall`) en les redéfinissant sur les nouveaux styles (compat des 5 fichiers appelants).

- [ ] **Step 1: Write the failing test**

`test/core/theme/typography_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/core/theme/typography.dart';

void main() {
  test('headlineXl matches test.html (40/48 w800)', () {
    final s = CpTypography.headlineXl();
    expect(s.fontSize, 40);
    expect(s.fontWeight, FontWeight.w800);
  });

  test('bodyMd matches test.html (16/24 w400)', () {
    final s = CpTypography.bodyMd();
    expect(s.fontSize, 16);
    expect(s.fontWeight, FontWeight.w400);
  });

  test('labelMd matches test.html (12 w500, ls 0.05em)', () {
    final s = CpTypography.labelMd();
    expect(s.fontSize, 12);
    expect(s.letterSpacing, closeTo(12 * 0.05, 0.001));
  });

  test('legacy alias still resolves', () {
    expect(CpTypography.h2().fontSize, CpTypography.headlineMd().fontSize);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/core/theme/typography_test.dart`
Expected: FAIL (`headlineXl` introuvable).

- [ ] **Step 3: Write minimal implementation**

`lib/core/theme/typography.dart` (remplacer tout le contenu) :
```dart
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Tokens typographiques — source : test.html (fontFamily/fontSize).
/// Headlines = Bricolage Grotesque · corps = Hanken Grotesk · labels = JetBrains Mono.
class CpTypography {
  // ── Headlines (Bricolage Grotesque) ──────────────────────
  static TextStyle headlineXl() => GoogleFonts.bricolageGrotesque(
        fontSize: 40, height: 48 / 40, fontWeight: FontWeight.w800,
        letterSpacing: 40 * -0.02);

  static TextStyle headlineLg() => GoogleFonts.bricolageGrotesque(
        fontSize: 32, height: 38 / 32, fontWeight: FontWeight.w700,
        letterSpacing: 32 * -0.01);

  static TextStyle headlineLgMobile() => GoogleFonts.bricolageGrotesque(
        fontSize: 26, height: 32 / 26, fontWeight: FontWeight.w700);

  static TextStyle headlineMd() => GoogleFonts.bricolageGrotesque(
        fontSize: 24, height: 30 / 24, fontWeight: FontWeight.w600);

  // ── Body (Hanken Grotesk) ────────────────────────────────
  static TextStyle bodyLg() => GoogleFonts.hankenGrotesk(
        fontSize: 18, height: 28 / 18, fontWeight: FontWeight.w400);

  static TextStyle bodyMd() => GoogleFonts.hankenGrotesk(
        fontSize: 16, height: 24 / 16, fontWeight: FontWeight.w400);

  static TextStyle bodySm() => GoogleFonts.hankenGrotesk(
        fontSize: 14, height: 20 / 14, fontWeight: FontWeight.w400);

  // ── Labels / prix (JetBrains Mono) ───────────────────────
  static TextStyle labelMd() => GoogleFonts.jetBrainsMono(
        fontSize: 12, height: 16 / 12, fontWeight: FontWeight.w500,
        letterSpacing: 12 * 0.05);

  static TextStyle labelSm() => GoogleFonts.jetBrainsMono(
        fontSize: 10, height: 14 / 10, fontWeight: FontWeight.w500);

  // ── Alias hérités (compat des call-sites existants) ──────
  static TextStyle display1()   => headlineXl();
  static TextStyle display2()   => headlineLg();
  static TextStyle h1()         => headlineLgMobile();
  static TextStyle h2()         => headlineMd();
  static TextStyle title()      => headlineMd().copyWith(fontSize: 17);
  static TextStyle body()       => bodyMd();
  static TextStyle small()      => bodySm();
  static TextStyle caption()    => bodySm().copyWith(fontSize: 12.5);
  static TextStyle subtitle()   => bodySm();
  static TextStyle specLabel()  => labelMd();
  static TextStyle mono()       => labelMd().copyWith(fontSize: 13);
  static TextStyle monoPrice()  => labelMd().copyWith(fontSize: 14, fontWeight: FontWeight.w600);
  static TextStyle monoSmall()  => labelSm();
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/core/theme/typography_test.dart`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/core/theme/typography.dart test/core/theme/typography_test.dart
git commit -m "feat(mobile): typography tokens (Hanken/Bricolage/JetBrains) from test.html"
```

---

### Task 4: ThemeData M3 (`app_theme.dart`)

**Files:**
- Modify (rewrite): `lib/core/theme/app_theme.dart`
- Test: `test/core/theme/app_theme_test.dart`

**Interfaces:**
- Consumes: `CpColors`, `CpTypography`, `CpRadius` (Tasks 1-3).
- Produces: `ThemeData buildAppTheme()` (signature inchangée — appelé en `lib/app.dart:26`).

- [ ] **Step 1: Write the failing test**

`test/core/theme/app_theme_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/core/theme/app_theme.dart';
import 'package:carpool_mobile/core/theme/colors.dart';

void main() {
  test('theme uses M3 palette', () {
    final t = buildAppTheme();
    expect(t.useMaterial3, isTrue);
    expect(t.colorScheme.primary, CpColors.primary);
    expect(t.colorScheme.outline, CpColors.outline);
    expect(t.scaffoldBackgroundColor, CpColors.background);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/core/theme/app_theme_test.dart`
Expected: FAIL — l'ancien `ColorScheme.light` ne définit pas `outline`, donc `colorScheme.outline` ne vaut pas `CpColors.outline` (`#717973`).

- [ ] **Step 3: Write minimal implementation**

`lib/core/theme/app_theme.dart` (remplacer tout le contenu) :
```dart
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'colors.dart';
import 'typography.dart';
import 'spacing.dart';

ThemeData buildAppTheme() {
  const scheme = ColorScheme(
    brightness: Brightness.light,
    primary: CpColors.primary,
    onPrimary: CpColors.onPrimary,
    primaryContainer: CpColors.primaryContainer,
    onPrimaryContainer: CpColors.onPrimaryContainer,
    secondary: CpColors.secondary,
    onSecondary: CpColors.onSecondary,
    secondaryContainer: CpColors.secondaryContainer,
    onSecondaryContainer: CpColors.onSecondaryContainer,
    tertiary: CpColors.tertiary,
    onTertiary: CpColors.onTertiary,
    tertiaryContainer: CpColors.tertiaryContainer,
    onTertiaryContainer: CpColors.onTertiaryContainer,
    error: CpColors.error,
    onError: CpColors.onError,
    errorContainer: CpColors.errorContainer,
    onErrorContainer: CpColors.onErrorContainer,
    surface: CpColors.surface,
    onSurface: CpColors.onSurface,
    surfaceContainerLowest: CpColors.surfaceContainerLowest,
    surfaceContainerLow: CpColors.surfaceContainerLow,
    surfaceContainer: CpColors.surfaceContainer,
    surfaceContainerHigh: CpColors.surfaceContainerHigh,
    surfaceContainerHighest: CpColors.surfaceContainerHighest,
    surfaceDim: CpColors.surfaceDim,
    surfaceBright: CpColors.surfaceBright,
    onSurfaceVariant: CpColors.onSurfaceVariant,
    outline: CpColors.outline,
    outlineVariant: CpColors.outlineVariant,
    inverseSurface: CpColors.inverseSurface,
    onInverseSurface: CpColors.inverseOnSurface,
    inversePrimary: CpColors.inversePrimary,
    surfaceTint: CpColors.surfaceTint,
  );

  final textTheme = TextTheme(
    displayLarge: CpTypography.headlineXl(),
    displayMedium: CpTypography.headlineLg(),
    headlineLarge: CpTypography.headlineLgMobile(),
    headlineMedium: CpTypography.headlineMd(),
    titleLarge: CpTypography.headlineMd().copyWith(fontSize: 17),
    bodyLarge: CpTypography.bodyLg(),
    bodyMedium: CpTypography.bodyMd(),
    bodySmall: CpTypography.bodySm(),
    labelLarge: CpTypography.labelMd(),
    labelSmall: CpTypography.labelSm(),
  ).apply(bodyColor: CpColors.onSurface, displayColor: CpColors.onSurface);

  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: CpColors.background,
    textTheme: GoogleFonts.hankenGroteskTextTheme(textTheme),
    appBarTheme: const AppBarTheme(
      backgroundColor: CpColors.surface,
      elevation: 0,
      scrolledUnderElevation: 0,
      foregroundColor: CpColors.primary,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: CpColors.surfaceContainerLowest,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(CpRadius.lg),
        borderSide: const BorderSide(color: CpColors.outlineVariant),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(CpRadius.lg),
        borderSide: const BorderSide(color: CpColors.outlineVariant),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(CpRadius.lg),
        borderSide: const BorderSide(color: CpColors.primary, width: 2),
      ),
    ),
  );
}
```

- [ ] **Step 4: Run full theme test suite + analyze**

Run: `flutter test test/core/theme/ && flutter analyze lib/core/theme`
Expected: tests PASS, analyze sans erreur.

- [ ] **Step 5: Commit**

```bash
git add lib/core/theme/app_theme.dart test/core/theme/app_theme_test.dart
git commit -m "feat(mobile): wire M3 ColorScheme + Hanken text theme"
```

---

## PHASE 2 — Bibliothèque de composants `cp_*`

> Convention commune : importer `core/theme/colors.dart`, `typography.dart`, `spacing.dart`. Feedback tactile via `AnimatedScale`/`GestureDetector` (équivalent `active:scale-95`). Icônes via `Icons` Flutter.

### Task 5: `CpCard` (réécrit) + ombre brutalist

**Files:**
- Modify (rewrite): `lib/shared/widgets/cp_card.dart`
- Test: `test/shared/widgets/cp_card_test.dart`

**Interfaces:**
- Consumes: `CpColors`, `CpRadius`, `CpShadows`, `CpSpacing`.
- Produces: `CpCard({required Widget child, EdgeInsetsGeometry padding, bool dashed = false, bool brutalist = false, Color? color, VoidCallback? onTap})`.

- [ ] **Step 1: Write the failing test**

`test/shared/widgets/cp_card_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_card.dart';

void main() {
  testWidgets('CpCard renders its child', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(body: CpCard(child: Text('hello'))),
    ));
    expect(find.text('hello'), findsOneWidget);
  });

  testWidgets('CpCard onTap fires', (tester) async {
    var tapped = false;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: CpCard(onTap: () => tapped = true, child: const Text('x'))),
    ));
    await tester.tap(find.text('x'));
    expect(tapped, isTrue);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/shared/widgets/cp_card_test.dart`
Expected: FAIL (API différente de l'ancien `cp_card.dart`).

- [ ] **Step 3: Write minimal implementation**

`lib/shared/widgets/cp_card.dart` (remplacer tout le contenu) :
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';

class CpCard extends StatelessWidget {
  const CpCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(CpSpacing.stackGap),
    this.dashed = false,
    this.brutalist = false,
    this.color,
    this.onTap,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final bool dashed;
  final bool brutalist;
  final Color? color;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final card = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: color ?? CpColors.surfaceContainerLowest,
        borderRadius: BorderRadius.circular(CpRadius.lg),
        border: Border.all(
          color: CpColors.outlineVariant,
          width: dashed ? 2 : 1,
        ),
        boxShadow: brutalist ? CpShadows.brutalist : null,
      ),
      child: child,
    );
    if (onTap == null) return card;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(CpRadius.lg),
        onTap: onTap,
        child: card,
      ),
    );
  }
}
```
> `dashed` : Flutter n'a pas de bordure pointillée native ; un trait plein épais (width 2) est l'approximation retenue. Bordure pointillée stricte = `CustomPainter` plus tard (hors-scope).

- [ ] **Step 4: Run test + vérifier les call-sites existants**

Run: `flutter test test/shared/widgets/cp_card_test.dart && flutter analyze lib/shared/widgets/cp_card.dart`
Expected: PASS. Puis `grep -rl cp_card.dart lib` (4 fichiers) : si l'ancienne API est utilisée, adapter ces call-sites dans le même commit.

- [ ] **Step 5: Commit**

```bash
git add lib/shared/widgets/cp_card.dart test/shared/widgets/cp_card_test.dart
git commit -m "feat(mobile): CpCard (surface/dashed/brutalist) per test.html"
```

---

### Task 6: `CpButton` + `CpIconButton`

**Files:**
- Create: `lib/shared/widgets/cp_button.dart`
- Test: `test/shared/widgets/cp_button_test.dart`

**Interfaces:**
- Produces:
  - `enum CpButtonVariant { primary, tertiaryContainer, outline, text }`
  - `CpButton({required String label, IconData? icon, required VoidCallback? onPressed, CpButtonVariant variant = CpButtonVariant.primary, double height = 64, bool fullWidth = true})`
  - `CpIconButton({required IconData icon, required VoidCallback? onPressed, Color background = Colors.transparent, Color foreground = CpColors.primary, double size = 40, Color? borderColor})`

- [ ] **Step 1: Write the failing test**

`test/shared/widgets/cp_button_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_button.dart';

void main() {
  testWidgets('CpButton shows label + icon, fires onPressed', (tester) async {
    var n = 0;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: CpButton(
        label: 'Ajouter un véhicule', icon: Icons.add_circle,
        onPressed: () => n++,
      )),
    ));
    expect(find.text('Ajouter un véhicule'), findsOneWidget);
    expect(find.byIcon(Icons.add_circle), findsOneWidget);
    await tester.tap(find.text('Ajouter un véhicule'));
    expect(n, 1);
  });

  testWidgets('CpIconButton fires onPressed', (tester) async {
    var n = 0;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: CpIconButton(icon: Icons.check, onPressed: () => n++)),
    ));
    await tester.tap(find.byIcon(Icons.check));
    expect(n, 1);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/shared/widgets/cp_button_test.dart`
Expected: FAIL (fichier/classe inexistants).

- [ ] **Step 3: Write minimal implementation**

`lib/shared/widgets/cp_button.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';

enum CpButtonVariant { primary, tertiaryContainer, outline, text }

class CpButton extends StatelessWidget {
  const CpButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.variant = CpButtonVariant.primary,
    this.height = 64,
    this.fullWidth = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final CpButtonVariant variant;
  final double height;
  final bool fullWidth;

  @override
  Widget build(BuildContext context) {
    late Color bg, fg;
    Border? border;
    switch (variant) {
      case CpButtonVariant.primary:
        bg = CpColors.primary; fg = CpColors.onPrimary;
      case CpButtonVariant.tertiaryContainer:
        bg = CpColors.tertiaryContainer; fg = CpColors.onTertiaryContainer;
      case CpButtonVariant.outline:
        bg = Colors.transparent; fg = CpColors.primary;
        border = Border.all(color: CpColors.outlineVariant);
      case CpButtonVariant.text:
        bg = Colors.transparent; fg = CpColors.primary;
    }
    return SizedBox(
      width: fullWidth ? double.infinity : null,
      height: height,
      child: CpPressable(
        onPressed: onPressed,
        child: Container(
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(CpRadius.lg),
            border: border,
          ),
          padding: const EdgeInsets.symmetric(horizontal: CpSpacing.stackGap),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[
                Icon(icon, color: fg),
                const SizedBox(width: CpSpacing.base),
              ],
              Text(label,
                  style: CpTypography.bodyMd()
                      .copyWith(color: fg, fontWeight: FontWeight.w600)),
            ],
          ),
        ),
      ),
    );
  }
}

class CpIconButton extends StatelessWidget {
  const CpIconButton({
    super.key,
    required this.icon,
    required this.onPressed,
    this.background = Colors.transparent,
    this.foreground = CpColors.primary,
    this.size = 40,
    this.borderColor,
  });

  final IconData icon;
  final VoidCallback? onPressed;
  final Color background;
  final Color foreground;
  final double size;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) {
    return CpPressable(
      onPressed: onPressed,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          color: background,
          shape: BoxShape.circle,
          border: borderColor != null ? Border.all(color: borderColor!) : null,
        ),
        child: Icon(icon, color: foreground, size: size * 0.5),
      ),
    );
  }
}

/// active:scale-95 — réduit légèrement à l'appui. Réutilisable (public).
class CpPressable extends StatefulWidget {
  const CpPressable({super.key, required this.child, required this.onPressed});
  final Widget child;
  final VoidCallback? onPressed;
  @override
  State<CpPressable> createState() => _CpPressableState();
}

class _CpPressableState extends State<CpPressable> {
  double _scale = 1;
  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: (_) => setState(() => _scale = 0.95),
      onTapUp: (_) => setState(() => _scale = 1),
      onTapCancel: () => setState(() => _scale = 1),
      onTap: widget.onPressed,
      child: AnimatedScale(
        scale: _scale,
        duration: const Duration(milliseconds: 100),
        child: widget.child,
      ),
    );
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/shared/widgets/cp_button_test.dart`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/shared/widgets/cp_button.dart test/shared/widgets/cp_button_test.dart
git commit -m "feat(mobile): CpButton + CpIconButton + CpPressable feedback"
```

---

### Task 7: `CpChip` / `CpBadge`

**Files:**
- Create: `lib/shared/widgets/cp_chip.dart`
- Test: `test/shared/widgets/cp_chip_test.dart`

**Interfaces:**
- Produces: `CpChip({required String label, Color background = CpColors.primaryFixed, Color foreground = CpColors.onPrimaryContainer, IconData? icon})` — pilule `labelMd` mono uppercase, radius full.

- [ ] **Step 1: Write the failing test**

`test/shared/widgets/cp_chip_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_chip.dart';

void main() {
  testWidgets('CpChip uppercases its label', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(body: CpChip(label: '1 Actif')),
    ));
    expect(find.text('1 ACTIF'), findsOneWidget);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/shared/widgets/cp_chip_test.dart`
Expected: FAIL (inexistant).

- [ ] **Step 3: Write minimal implementation**

`lib/shared/widgets/cp_chip.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';

class CpChip extends StatelessWidget {
  const CpChip({
    super.key,
    required this.label,
    this.background = CpColors.primaryFixed,
    this.foreground = CpColors.onPrimaryContainer,
    this.icon,
  });

  final String label;
  final Color background;
  final Color foreground;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(CpRadius.full),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 14, color: foreground),
            const SizedBox(width: 4),
          ],
          Text(label.toUpperCase(),
              style: CpTypography.labelMd().copyWith(color: foreground)),
        ],
      ),
    );
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/shared/widgets/cp_chip_test.dart`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/shared/widgets/cp_chip.dart test/shared/widgets/cp_chip_test.dart
git commit -m "feat(mobile): CpChip pill (mono uppercase) per test.html"
```

---

### Task 8: `CpStatCard`

**Files:**
- Create: `lib/shared/widgets/cp_stat_card.dart`
- Test: `test/shared/widgets/cp_stat_card_test.dart`

**Interfaces:**
- Consumes: `CpCard`.
- Produces: `CpStatCard({required String label, required String value, IconData? decoIcon, Widget? footer})` — `label` en `labelMd` uppercase, `value` en `headlineXl` primary, `decoIcon` en filigrane bas-droite (opacité ~5%).

- [ ] **Step 1: Write the failing test**

`test/shared/widgets/cp_stat_card_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_stat_card.dart';

void main() {
  testWidgets('CpStatCard shows label and value', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(body: CpStatCard(
        label: 'Revenus ce mois', value: '125 000 FCFA',
        decoIcon: Icons.payments,
      )),
    ));
    expect(find.text('REVENUS CE MOIS'), findsOneWidget);
    expect(find.text('125 000 FCFA'), findsOneWidget);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/shared/widgets/cp_stat_card_test.dart`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`lib/shared/widgets/cp_stat_card.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';
import 'cp_card.dart';

class CpStatCard extends StatelessWidget {
  const CpStatCard({
    super.key,
    required this.label,
    required this.value,
    this.decoIcon,
    this.footer,
  });

  final String label;
  final String value;
  final IconData? decoIcon;
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    return CpCard(
      padding: const EdgeInsets.all(CpSpacing.stackGap),
      child: Stack(
        children: [
          if (decoIcon != null)
            Positioned(
              right: -16, bottom: -16,
              child: Opacity(
                opacity: 0.05,
                child: Icon(decoIcon, size: 120, color: CpColors.primary),
              ),
            ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label.toUpperCase(),
                  style: CpTypography.labelMd()
                      .copyWith(color: CpColors.onSurfaceVariant)),
              const SizedBox(height: CpSpacing.base),
              Text(value,
                  style: CpTypography.headlineXl()
                      .copyWith(color: CpColors.primary)),
              if (footer != null) ...[
                const SizedBox(height: CpSpacing.stackGap),
                footer!,
              ],
            ],
          ),
        ],
      ),
    );
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/shared/widgets/cp_stat_card_test.dart`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/shared/widgets/cp_stat_card.dart test/shared/widgets/cp_stat_card_test.dart
git commit -m "feat(mobile): CpStatCard (earnings/stat) per test.html"
```

---

### Task 9: `CpListRow` + `CpProgressBar`

**Files:**
- Create: `lib/shared/widgets/cp_list_row.dart`
- Create: `lib/shared/widgets/cp_progress_bar.dart`
- Test: `test/shared/widgets/cp_list_row_test.dart`

**Interfaces:**
- Consumes: `CpCard`.
- Produces:
  - `CpProgressBar({required double value, Color background = CpColors.secondaryContainer, Color foreground = CpColors.primaryContainer, double height = 6})` — barre arrondie, `value` ∈ [0,1].
  - `CpListRow({Widget? leading, required String title, String? subtitle, Widget? trailing, Widget? below, VoidCallback? onTap})` — titre `bodyMd` bold + sous-ligne `bodySm` on-surface-variant.

- [ ] **Step 1: Write the failing test**

`test/shared/widgets/cp_list_row_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_list_row.dart';
import 'package:carpool_mobile/shared/widgets/cp_progress_bar.dart';

void main() {
  testWidgets('CpListRow shows title + subtitle', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(body: CpListRow(
        title: 'Pape · Dakar → Saint-Louis', subtitle: 'En cours de trajet')),
    ));
    expect(find.text('Pape · Dakar → Saint-Louis'), findsOneWidget);
    expect(find.text('En cours de trajet'), findsOneWidget);
  });

  testWidgets('CpProgressBar builds with value', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(body: CpProgressBar(value: 0.66)),
    ));
    expect(find.byType(CpProgressBar), findsOneWidget);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/shared/widgets/cp_list_row_test.dart`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`lib/shared/widgets/cp_progress_bar.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';

class CpProgressBar extends StatelessWidget {
  const CpProgressBar({
    super.key,
    required this.value,
    this.background = CpColors.secondaryContainer,
    this.foreground = CpColors.primaryContainer,
    this.height = 6,
  });

  final double value;
  final Color background;
  final Color foreground;
  final double height;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(CpRadius.full),
      child: LinearProgressIndicator(
        value: value.clamp(0, 1),
        minHeight: height,
        backgroundColor: background,
        valueColor: AlwaysStoppedAnimation<Color>(foreground),
      ),
    );
  }
}
```

`lib/shared/widgets/cp_list_row.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';
import 'cp_card.dart';

class CpListRow extends StatelessWidget {
  const CpListRow({
    super.key,
    this.leading,
    required this.title,
    this.subtitle,
    this.trailing,
    this.below,
    this.onTap,
  });

  final Widget? leading;
  final String title;
  final String? subtitle;
  final Widget? trailing;
  final Widget? below;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return CpCard(
      padding: const EdgeInsets.all(CpSpacing.stackGap),
      onTap: onTap,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (leading != null) ...[
            leading!,
            const SizedBox(width: CpSpacing.stackGap),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(title,
                              style: CpTypography.bodyMd()
                                  .copyWith(fontWeight: FontWeight.w700)),
                          if (subtitle != null)
                            Text(subtitle!,
                                style: CpTypography.bodySm().copyWith(
                                    color: CpColors.onSurfaceVariant)),
                        ],
                      ),
                    ),
                    if (trailing != null) trailing!,
                  ],
                ),
                if (below != null) ...[
                  const SizedBox(height: CpSpacing.inlineGap),
                  below!,
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/shared/widgets/cp_list_row_test.dart`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/shared/widgets/cp_list_row.dart lib/shared/widgets/cp_progress_bar.dart test/shared/widgets/cp_list_row_test.dart
git commit -m "feat(mobile): CpListRow + CpProgressBar per test.html"
```

---

### Task 10: `CpBanner`

**Files:**
- Create: `lib/shared/widgets/cp_banner.dart`
- Test: `test/shared/widgets/cp_banner_test.dart`

**Interfaces:**
- Produces: `CpBanner({required IconData icon, required String title, String? subtitle, VoidCallback? onTap, Color background = CpColors.primaryContainer, Color foreground = CpColors.onPrimaryContainer})` — bannière + chevron_right.

- [ ] **Step 1: Write the failing test**

`test/shared/widgets/cp_banner_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_banner.dart';

void main() {
  testWidgets('CpBanner shows title + chevron', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(body: CpBanner(
        icon: Icons.verified, title: 'Hôte Vérifié',
        subtitle: 'Votre profil est complet et visible')),
    ));
    expect(find.text('Hôte Vérifié'), findsOneWidget);
    expect(find.byIcon(Icons.chevron_right), findsOneWidget);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/shared/widgets/cp_banner_test.dart`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`lib/shared/widgets/cp_banner.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';

class CpBanner extends StatelessWidget {
  const CpBanner({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.onTap,
    this.background = CpColors.primaryContainer,
    this.foreground = CpColors.onPrimaryContainer,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback? onTap;
  final Color background;
  final Color foreground;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(CpRadius.lg),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(CpSpacing.stackGap),
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(CpRadius.lg),
        ),
        child: Row(
          children: [
            Icon(icon, color: foreground),
            const SizedBox(width: CpSpacing.inlineGap),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title,
                      style: CpTypography.bodyMd()
                          .copyWith(color: foreground, fontWeight: FontWeight.w700)),
                  if (subtitle != null)
                    Text(subtitle!,
                        style: CpTypography.labelMd()
                            .copyWith(color: foreground.withValues(alpha: 0.9))),
                ],
              ),
            ),
            Icon(Icons.chevron_right, color: foreground),
          ],
        ),
      ),
    );
  }
}
```
> `withValues(alpha:)` requiert Flutter récent ; si l'API n'est pas disponible, utiliser `foreground.withOpacity(0.9)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/shared/widgets/cp_banner_test.dart`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/shared/widgets/cp_banner.dart test/shared/widgets/cp_banner_test.dart
git commit -m "feat(mobile): CpBanner (verification/info) per test.html"
```

---

### Task 11: `CpTopAppBar` + `CpBottomNav`

**Files:**
- Create: `lib/shared/widgets/cp_top_app_bar.dart`
- Create: `lib/shared/widgets/cp_bottom_nav.dart`
- Test: `test/shared/widgets/cp_shell_test.dart`

**Interfaces:**
- Produces:
  - `CpTopAppBar({VoidCallback? onMenu, Widget? avatar, VoidCallback? onAvatar})` implements `PreferredSizeWidget` (hauteur 64) — menu, wordmark `carPool` (`headlineMd` bold primary), avatar.
  - `class CpNavItem { const CpNavItem({required IconData icon, required IconData activeIcon, required String label}); }`
  - `CpBottomNav({required int currentIndex, required ValueChanged<int> onTap, required List<CpNavItem> items})` — état actif `tertiary` + `activeIcon`.

- [ ] **Step 1: Write the failing test**

`test/shared/widgets/cp_shell_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_top_app_bar.dart';
import 'package:carpool_mobile/shared/widgets/cp_bottom_nav.dart';

void main() {
  testWidgets('CpTopAppBar shows wordmark', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(appBar: CpTopAppBar()),
    ));
    expect(find.text('carPool'), findsOneWidget);
  });

  testWidgets('CpBottomNav taps report index', (tester) async {
    var idx = 0;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        bottomNavigationBar: CpBottomNav(
          currentIndex: 0,
          onTap: (i) => idx = i,
          items: const [
            CpNavItem(icon: Icons.search, activeIcon: Icons.search, label: 'Search'),
            CpNavItem(icon: Icons.directions_car_outlined, activeIcon: Icons.directions_car, label: 'Trips'),
          ],
        ),
      ),
    ));
    await tester.tap(find.text('Trips'));
    expect(idx, 1);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/shared/widgets/cp_shell_test.dart`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`lib/shared/widgets/cp_top_app_bar.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';

class CpTopAppBar extends StatelessWidget implements PreferredSizeWidget {
  const CpTopAppBar({super.key, this.onMenu, this.avatar, this.onAvatar});

  final VoidCallback? onMenu;
  final Widget? avatar;
  final VoidCallback? onAvatar;

  @override
  Size get preferredSize => const Size.fromHeight(64);

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 64,
      decoration: const BoxDecoration(
        color: CpColors.surface,
        border: Border(bottom: BorderSide(color: CpColors.outlineVariant)),
      ),
      padding: const EdgeInsets.symmetric(horizontal: CpSpacing.containerMargin),
      child: Row(
        children: [
          GestureDetector(
            onTap: onMenu,
            child: const Icon(Icons.menu, color: CpColors.primary),
          ),
          const SizedBox(width: CpSpacing.base),
          Text('carPool',
              style: CpTypography.headlineMd()
                  .copyWith(color: CpColors.primary, fontWeight: FontWeight.w700)),
          const Spacer(),
          GestureDetector(
            onTap: onAvatar,
            child: ClipOval(
              child: SizedBox(
                width: 32, height: 32,
                child: avatar ??
                    Container(color: CpColors.secondaryContainer,
                        child: const Icon(Icons.person, size: 20,
                            color: CpColors.onSecondaryContainer)),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
```

`lib/shared/widgets/cp_bottom_nav.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/typography.dart';

class CpNavItem {
  const CpNavItem({required this.icon, required this.activeIcon, required this.label});
  final IconData icon;
  final IconData activeIcon;
  final String label;
}

class CpBottomNav extends StatelessWidget {
  const CpBottomNav({
    super.key,
    required this.currentIndex,
    required this.onTap,
    required this.items,
  });

  final int currentIndex;
  final ValueChanged<int> onTap;
  final List<CpNavItem> items;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: CpColors.surface,
        border: Border(top: BorderSide(color: CpColors.outlineVariant)),
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 72,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              for (var i = 0; i < items.length; i++)
                _navButton(i, items[i], i == currentIndex),
            ],
          ),
        ),
      ),
    );
  }

  Widget _navButton(int i, CpNavItem item, bool active) {
    final color = active ? CpColors.tertiary : CpColors.onSurfaceVariant;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => onTap(i),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(active ? item.activeIcon : item.icon, color: color),
            const SizedBox(height: 2),
            Text(item.label,
                style: CpTypography.labelMd().copyWith(
                    color: color,
                    fontWeight: active ? FontWeight.w700 : FontWeight.w500)),
          ],
        ),
      ),
    );
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/shared/widgets/cp_shell_test.dart`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/shared/widgets/cp_top_app_bar.dart lib/shared/widgets/cp_bottom_nav.dart test/shared/widgets/cp_shell_test.dart
git commit -m "feat(mobile): CpTopAppBar + CpBottomNav shell per test.html"
```

---

### Task 12: `CpTextField` + `CpStepper`

**Files:**
- Create: `lib/shared/widgets/cp_text_field.dart`
- Create: `lib/shared/widgets/cp_stepper.dart`
- Test: `test/shared/widgets/cp_text_field_test.dart`

**Interfaces:**
- Produces:
  - `CpTextField({String? label, String? hint, TextEditingController? controller, TextInputType? keyboardType, Widget? prefix, int? maxLength})` — utilise `inputDecorationTheme` global.
  - `CpStepper({required int currentStep, required int totalSteps, List<String>? labels})` — segments de progression.

- [ ] **Step 1: Write the failing test**

`test/shared/widgets/cp_text_field_test.dart`:
```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_text_field.dart';
import 'package:carpool_mobile/shared/widgets/cp_stepper.dart';

void main() {
  testWidgets('CpTextField accepts input', (tester) async {
    final c = TextEditingController();
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: CpTextField(label: 'Téléphone', controller: c)),
    ));
    await tester.enterText(find.byType(TextField), '770000000');
    expect(c.text, '770000000');
  });

  testWidgets('CpStepper builds for step 2/3', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(body: CpStepper(currentStep: 2, totalSteps: 3)),
    ));
    expect(find.byType(CpStepper), findsOneWidget);
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/shared/widgets/cp_text_field_test.dart`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`lib/shared/widgets/cp_text_field.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';

class CpTextField extends StatelessWidget {
  const CpTextField({
    super.key,
    this.label,
    this.hint,
    this.controller,
    this.keyboardType,
    this.prefix,
    this.maxLength,
  });

  final String? label;
  final String? hint;
  final TextEditingController? controller;
  final TextInputType? keyboardType;
  final Widget? prefix;
  final int? maxLength;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (label != null) ...[
          Text(label!,
              style: CpTypography.labelMd()
                  .copyWith(color: CpColors.onSurfaceVariant)),
          const SizedBox(height: CpSpacing.base),
        ],
        TextField(
          controller: controller,
          keyboardType: keyboardType,
          maxLength: maxLength,
          decoration: InputDecoration(hintText: hint, prefixIcon: prefix),
        ),
      ],
    );
  }
}
```

`lib/shared/widgets/cp_stepper.dart`:
```dart
import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';

class CpStepper extends StatelessWidget {
  const CpStepper({
    super.key,
    required this.currentStep,
    required this.totalSteps,
    this.labels,
  });

  final int currentStep;
  final int totalSteps;
  final List<String>? labels;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var i = 1; i <= totalSteps; i++) ...[
          Expanded(
            child: Container(
              height: 6,
              decoration: BoxDecoration(
                color: i <= currentStep
                    ? CpColors.primary
                    : CpColors.secondaryContainer,
                borderRadius: BorderRadius.circular(CpRadius.full),
              ),
            ),
          ),
          if (i < totalSteps) const SizedBox(width: CpSpacing.base),
        ],
      ],
    );
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/shared/widgets/cp_text_field_test.dart`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/shared/widgets/cp_text_field.dart lib/shared/widgets/cp_stepper.dart test/shared/widgets/cp_text_field_test.dart
git commit -m "feat(mobile): CpTextField + CpStepper per test.html"
```

---

### Task 13: Régression bibliothèque + restyle widgets hérités

**Files:**
- Modify (si nécessaire): `lib/shared/widgets/cp_status_chip.dart`, `cp_rating.dart`, `cp_header.dart`, `cp_car_illustration.dart`
- Verify: tous les call-sites existants

- [ ] **Step 1: Run full analyze to find breakages**

Run: `flutter analyze lib`
Expected: lister tous les usages d'API obsolète. Les alias couleurs (Task 1) et typo (Task 3) couvrent la majorité — il ne devrait rester que des `info` de dépréciation, pas d'erreurs.

- [ ] **Step 2: Fix any compile errors (not warnings)**

Pour chaque **erreur** (pas warning) : remapper sur le nouveau token/style. `cp_status_chip`, `cp_rating`, `cp_header`, `cp_car_illustration` doivent référencer la nouvelle API `CpColors`/`CpTypography`. Ne pas réécrire ce qui compile et reste visuellement cohérent.

- [ ] **Step 3: Run full test suite**

Run: `flutter test`
Expected: tous les tests PASS (theme + widgets `cp_*`).

- [ ] **Step 4: Smoke-test the theme switch**

Run: `flutter run -d <device>` (ou `flutter build apk --debug`) — vérifier qu'aucun écran ne crashe et que la palette verte/lavande s'applique globalement.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore(mobile): align legacy widgets to M3 tokens, green build"
```

---

## PHASE 3 — Écrans (assemblage des `cp_*`)

> **Méthode commune à chaque écran :** ouvrir `test.html` à la plage indiquée, reproduire la structure section par section en composant **exclusivement** les widgets `cp_*` (Phase 2) + primitives de layout (`Column`, `Row`, `Padding`, `SingleChildScrollView`, `PageView`). Conserver les chaînes de texte exactes de la maquette. **Conserver le câblage existant** (providers Riverpod / navigation go_router) — on remplace uniquement l'arbre de widgets dans `build()`. Après chaque écran : `flutter analyze` propre + comparaison visuelle à la maquette.
>
> Pas de test pixel ; ajouter un widget test « se construit sans exception » uniquement si l'écran s'instancie sans provider lourd (sinon s'appuyer sur `flutter analyze` + revue visuelle).

### Task 14: Écran Auth / OTP

**Files:**
- Modify: `lib/features/auth/presentation/phone_input_screen.dart`
- Modify: `lib/features/auth/presentation/otp_input_screen.dart`

**Source maquette :** `test.html` L1639-1916 (`carPool - Authentification`). Comparer avec L476-725 ; si L476 est plus complète, l'utiliser — confirmer par diff visuel.

**Composition (phone_input_screen) :**
- Pas de `CpTopAppBar` ni `CpBottomNav` (écran transactionnel — shells supprimés, cf. maquette).
- `Scaffold` fond `surface`, contenu centré, padding `containerMargin`.
- Bloc identité de marque : wordmark `carPool` (`CpTypography.headlineXl()` primary) + sous-titre `bodyMd`.
- `CpCard` (login card) : `CpTextField(label: 'Numéro de téléphone', prefix: indicatif, keyboardType: TextInputType.phone)` + `CpButton(label: 'Continuer', variant: CpButtonVariant.primary, onPressed: …)` câblé sur le provider d'auth existant.
- Section « trust badges » : `Row` d'items icône+texte (réutiliser `CpChip` ou petits `Row` icône+`bodySm`).

**Composition (otp_input_screen) :**
- Même shell transactionnel.
- Titre `headlineMd` + instruction `bodyMd`.
- Saisie OTP (6 cases) : composer avec `CpTextField` (maxLength 6) OU restyler le widget OTP existant. Ne pas casser la logique de vérification.
- `CpButton(label: 'Vérifier')` + `CpButton(label: 'Renvoyer le code', variant: CpButtonVariant.text)`.

- [ ] **Step 1:** Lire la plage maquette + le contenu actuel des 2 fichiers ; repérer le câblage provider à conserver.
- [ ] **Step 2:** Réécrire `build()` de `phone_input_screen.dart` selon la composition.
- [ ] **Step 3:** Réécrire `build()` de `otp_input_screen.dart`.
- [ ] **Step 4:** `flutter analyze lib/features/auth` → propre. Lancer l'app, comparer à la maquette.
- [ ] **Step 5: Commit**

```bash
git add lib/features/auth/presentation
git commit -m "feat(mobile): redesign auth/OTP per test.html"
```

---

### Task 15: Écran Recherche

**Files:**
- Modify: `lib/features/home/presentation/tabs/search_screen.dart`
- Modify (si besoin): `lib/features/search/presentation/widgets/search_result_card.dart`

**Source maquette :** `test.html` L2639-2983 (`Trouvez un véhicule à Dakar`). Comparer à L1917-2266.

**Composition :**
- `Scaffold` avec `CpTopAppBar` + `CpBottomNav` (onglet Search actif).
- Barre de recherche / filtres : `CpTextField(hint: 'Où allez-vous ?')` + rangée scrollable de `CpChip` (type, budget, chauffeur, auto, clim).
- Bascule liste/carte si présente dans la maquette (sinon liste seule).
- Liste de résultats : `ListView` de `search_result_card` restylée → chaque carte = `CpCard` (photo, marque/modèle, prix/jour `CpTypography.monoPrice()`, note `CpRating`, distance, badges `CpChip`). Conserver le provider de recherche existant.

- [ ] **Step 1:** Lire la plage maquette + `search_screen.dart` + `search_result_card.dart`.
- [ ] **Step 2:** Restyler `search_result_card.dart` avec `CpCard`/`CpChip`/`CpRating`.
- [ ] **Step 3:** Réécrire `build()` de `search_screen.dart` (app bar + filtres + liste).
- [ ] **Step 4:** `flutter analyze lib/features/home lib/features/search` → propre. Comparer à la maquette.
- [ ] **Step 5: Commit**

```bash
git add lib/features/home/presentation/tabs/search_screen.dart lib/features/search/presentation/widgets/search_result_card.dart
git commit -m "feat(mobile): redesign search screen per test.html"
```

---

### Task 16: Écran Fiche véhicule

**Files:**
- Modify: `lib/features/search/presentation/public_vehicle_detail_screen.dart`
- Modify (si applicable): `lib/features/listing/presentation/vehicle_detail_screen.dart`

**Source maquette :** `test.html` L4724-5034 (`Dacia Logan 2019 - carPool Details`). Comparer à L4398-4723.

**Composition :**
- Galerie photos en tête (`PageView` swipe horizontal).
- Titre véhicule (`CpTypography.headlineMd()`) + note `CpRating`.
- Bloc prix : tarif + caution + livraison (mono, `CpStatCard` ou bloc dédié).
- Specs en icônes : `Wrap`/`Row` d'items icône+label (places, carburant, boîte, clim, km).
- Profil hôte : `CpListRow` (avatar + nom + ancienneté/taux réponse).
- Règles de location : liste.
- Localisation : carte approximative (placeholder stylé ou widget carte projet).
- Section avis : 5 derniers (`CpListRow` + `CpRating`) + lien « voir tous » (`CpButton` variant text).
- Boutons sticky bas : `CpButton(label: 'Réserver', variant: primary)` + `CpButton(label: 'Contacter', variant: outline)` via `bottomNavigationBar` ou `Stack`.

- [ ] **Step 1:** Lire la plage maquette + le(s) fichier(s) fiche + le provider de détail existant.
- [ ] **Step 2:** Réécrire `build()` de `public_vehicle_detail_screen.dart`.
- [ ] **Step 3:** Aligner `vehicle_detail_screen.dart` (host) sur le même langage visuel si encore utilisé.
- [ ] **Step 4:** `flutter analyze lib/features/search lib/features/listing` → propre. Comparer à la maquette.
- [ ] **Step 5: Commit**

```bash
git add lib/features/search/presentation/public_vehicle_detail_screen.dart lib/features/listing/presentation/vehicle_detail_screen.dart
git commit -m "feat(mobile): redesign vehicle detail per test.html"
```

---

### Task 17: Écran KYC onboarding

**Files:**
- Modify: `lib/features/kyc/presentation/kyc_intro_screen.dart`
- Modify: `lib/features/kyc/presentation/kyc_doc_capture_screen.dart`
- Modify: `lib/features/kyc/presentation/kyc_selfie_screen.dart`
- Modify (si besoin): `kyc_review_screen.dart`, `kyc_pending_screen.dart`

**Source maquette :** `test.html` L1026-1289 (`Guest Onboarding - KYC Verification`).

**Composition :**
- `CpTopAppBar` simplifié (titre KYC, sans bottom nav).
- `CpStepper` en tête (étapes KYC).
- Bannière SLA/confiance : `CpBanner` (« Validation sous 24h » / assurance).
- Sections d'upload : `CpCard` par document (Permis recto/verso, Selfie) avec zone d'upload (icône + label + état). **Conserver la logique de capture/upload existante** (Cloudinary/overlay).
- Bloc confidentialité : texte + icône.
- Bouton d'action fixe en bas : `CpButton(label: 'Soumettre', variant: primary)`.

- [ ] **Step 1:** Lire la plage maquette + les écrans KYC + la logique de capture à préserver.
- [ ] **Step 2:** Réécrire `build()` de `kyc_intro_screen.dart` (stepper + bannière + sections upload).
- [ ] **Step 3:** Restyler `kyc_doc_capture_screen.dart` et `kyc_selfie_screen.dart` (cartes + boutons), logique inchangée.
- [ ] **Step 4:** `flutter analyze lib/features/kyc` → propre. Comparer à la maquette.
- [ ] **Step 5: Commit**

```bash
git add lib/features/kyc/presentation
git commit -m "feat(mobile): redesign KYC onboarding per test.html"
```

---

### Task 18: Écran Tableau de bord Hôte

**Files:**
- Modify: le fichier qui rend le dashboard hôte (à confirmer en Step 1 — candidat `lib/features/home/presentation/tabs/my_listings_screen.dart`)
- Reference: `lib/features/home/presentation/home_shell.dart` (intégration bottom nav)

**Source maquette :** `test.html` L2984-3241 (`Tableau de Bord Hôte`, version standardisée).

**Composition (mappage direct de la maquette) :**
- `CpTopAppBar(onMenu, avatar)`.
- Titre `Tableau de Bord Hôte` (`headlineMd`).
- `CpStatCard(label: 'Revenus ce mois', value: '… FCFA', decoIcon: Icons.payments, footer: Row[Icon(schedule) + 'Prochain virement: J+1 après check-out'])`.
- 2 `CpButton` : `Ajouter un véhicule` (primary, `Icons.add_circle`) + `Gérer le calendrier` (tertiaryContainer, `Icons.calendar_month`).
- Section « Trajets en cours » : en-tête + `CpChip('1 Actif')` ; `CpListRow` (vignette + 'Pape · Dakar → Saint-Louis' + sous-ligne 'En cours de trajet' + trailing `Icons.directions_car` + `below: CpProgressBar(value: 0.66)`).
- Section « Demandes en attente » : `CpCard(dashed: true)` avec avatar + nom + sous-ligne + 2 `CpIconButton` (close → `borderColor: error`/`foreground: error` ; check → `background: primary`/`foreground: onPrimary`).
- `CpBanner(icon: Icons.verified, title: 'Hôte Vérifié', subtitle: 'Votre profil est complet et visible')`.
- `CpBottomNav` (Search/Trips/Inbox/Profile) — géré par `home_shell` si l'écran est un tab.

- [ ] **Step 1:** `grep -rn "Tableau de Bord\|Revenus\|host" lib/features/home` pour identifier le fichier du dashboard ; lire la maquette L2984-3241 + le provider de données hôte existant.
- [ ] **Step 2:** Réécrire `build()` du tab hôte selon la composition (données depuis le provider existant, valeurs maquette en fallback de démo).
- [ ] **Step 3:** Vérifier l'intégration `home_shell` / `CpBottomNav` (onglet actif).
- [ ] **Step 4:** `flutter analyze lib/features/home` → propre. Comparer à la maquette.
- [ ] **Step 5: Commit**

```bash
git add lib/features/home/presentation
git commit -m "feat(mobile): redesign host dashboard per test.html"
```

---

### Task 19: Écran Suivi de trajet

**Files:**
- Create or Modify: `lib/features/home/presentation/trip_tracking_screen.dart` (créer si absent ; sinon modifier l'existant)
- Modify (si nouveau): `lib/core/router/` pour exposer la route

**Source maquette :** `test.html` L1290-1638 (`Real-time Trip Tracking`).

**Composition :**
- `CpTopAppBar` (composant partagé).
- Zone carte plein écran : widget carte du projet (Google Maps) OU placeholder stylé (`Container` surface-container avec markers simulés) — au plus proche de la maquette.
- Overlays : marker véhicule, marker destination.
- Carte d'info trajet en bas (`CpCard` sticky) : conducteur/véhicule, statut, ETA, `CpProgressBar`, `CpButton` (ex. 'Contacter', 'Détails').

- [ ] **Step 1:** Vérifier l'existence d'un écran de tracking + lire la maquette L1290-1638. `grep -rn "GoogleMap\|google_maps_flutter\|maps" lib pubspec.yaml` : si une carte existe, l'utiliser ; sinon placeholder stylé (documenter la limite).
- [ ] **Step 2:** Créer/réécrire `trip_tracking_screen.dart` (carte/placeholder + overlays + carte d'info).
- [ ] **Step 3:** Si nouvel écran, ajouter la route dans le router + un point d'entrée depuis le dashboard/trips.
- [ ] **Step 4:** `flutter analyze` sur les fichiers touchés → propre. Comparer à la maquette.
- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(mobile): trip tracking screen per test.html"
```

---

### Task 20: Passe finale — cohérence & nettoyage

- [ ] **Step 1:** `flutter analyze lib` complet → 0 erreur. Lister les warnings de dépréciation restants (usages d'alias couleurs hérités) ; migrer les call-sites simples vers les nouveaux tokens si rapide.
- [ ] **Step 2:** `flutter test` complet → tout PASS.
- [ ] **Step 3:** Parcours visuel des 6 écrans côte à côte avec leurs maquettes `test.html`. Noter tout écart restant.
- [ ] **Step 4:** Mettre à jour `apps/mobile/README.md` : nouvelle source de design (`test.html`) + bibliothèque `cp_*`.
- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore(mobile): final design-system consistency pass"
```

---

## Self-Review (couverture du spec)

- **§2 Design system** → Tasks 1-4 (couleurs, espacement, typo, theme). ✅ Valeurs verbatim de test.html.
- **§3.1 core/theme réécrit** → Tasks 1-4. ✅
- **§3.2 Bibliothèque cp_*** → Tasks 5-13 (Card, Button/IconButton, Chip, StatCard, ListRow, ProgressBar, Banner, TopAppBar, BottomNav, TextField, Stepper, + restyle hérités). ✅
- **§3.3 6 écrans** → Tasks 14-19 (Auth, Recherche, Fiche, KYC, Dashboard hôte, Suivi trajet). ✅
- **§4 Fidélité/limites** → notes intégrées (dashed border, brutalist shadow, carte placeholder, images distantes). ✅
- **§5 Tests** → widget test par composant + analyze + validation visuelle. ✅
- **§6 Hors-scope** → respecté (aucune tâche ne touche design-tokens/web/admin/api ni la logique métier). ✅
- **§7 Ordre de livraison** → Phases 1→2→3, parcours guest priorisé (Auth→Recherche→Fiche→KYC avant Dashboard/Suivi). ✅

**Placeholder scan :** Les tâches écrans (14-19) référencent `test.html` comme source visuelle plutôt que de dupliquer ~3000 lignes de markup — c'est un document fourni, pas un placeholder ; chaque tâche liste la composition exacte en `cp_*` et les chaînes de texte. Foundation + composants (Tasks 1-13) ont du code complet compilable et testé.

**Cohérence des types :** noms vérifiés entre tâches — `CpButtonVariant` (Task 6) réutilisé Tasks 14/16/19 ; `CpNavItem`/`CpBottomNav` (Task 11) réutilisés Tasks 15/18 ; `CpCard`/`CpListRow`/`CpStatCard`/`CpChip`/`CpBanner`/`CpProgressBar`/`CpStepper`/`CpTextField` signatures stables et consommées par les écrans.
