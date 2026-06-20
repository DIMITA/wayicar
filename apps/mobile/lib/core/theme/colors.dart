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
