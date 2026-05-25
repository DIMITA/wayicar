import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'colors.dart';
import 'typography.dart';

ThemeData buildAppTheme() {
  final textTheme = TextTheme(
    displayLarge: CpTypography.display1(),
    displayMedium: CpTypography.display2(),
    headlineLarge: CpTypography.h1(),
    headlineMedium: CpTypography.h2(),
    titleLarge: CpTypography.title(),
    titleMedium: CpTypography.title(),
    titleSmall: CpTypography.title(),
    bodyLarge: CpTypography.body(),
    bodyMedium: CpTypography.small(),
    bodySmall: CpTypography.caption(),
    labelLarge: CpTypography.subtitle(),
    labelSmall: CpTypography.specLabel(),
  );

  return ThemeData(
    useMaterial3: true,
    colorScheme: const ColorScheme.light(
      primary: CpColors.cocoa,
      secondary: CpColors.terra,
      surface: CpColors.paper,
      error: CpColors.bad,
    ),
    scaffoldBackgroundColor: CpColors.paper,

    /// Use Inter (cp-sans substitute) as the base text theme
    textTheme: GoogleFonts.interTextTheme(textTheme),

    /// AppBar — transparent fallback; brand screens use CpHeader instead
    appBarTheme: AppBarTheme(
      backgroundColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      foregroundColor: CpColors.cocoa,
      titleTextStyle: CpTypography.h2().copyWith(color: CpColors.cocoa),
    ),

    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(14)),
        borderSide: BorderSide.none,
      ),
    ),

    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: CpColors.cocoa,
        foregroundColor: CpColors.cream,
        shape: const StadiumBorder(),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
        textStyle: CpTypography.body().copyWith(
          fontWeight: FontWeight.w600,
          fontSize: 15,
        ),
      ),
    ),
  );
}
