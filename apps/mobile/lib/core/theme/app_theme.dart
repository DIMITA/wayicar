import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'colors.dart';
import 'spacing.dart';
import 'typography.dart';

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
