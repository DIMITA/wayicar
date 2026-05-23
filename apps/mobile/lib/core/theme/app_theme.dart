import 'package:flutter/material.dart';
import 'colors.dart';
import 'typography.dart';

ThemeData buildAppTheme() {
  return ThemeData(
    useMaterial3: true,
    colorScheme: const ColorScheme.light(
      primary: CpColors.cocoa,
      secondary: CpColors.terra,
      surface: CpColors.paper,
      error: CpColors.bad,
    ),
    scaffoldBackgroundColor: CpColors.paper,
    textTheme: const TextTheme(
      displayLarge: CpTypography.display1,
      displayMedium: CpTypography.display2,
      headlineMedium: CpTypography.h1,
      headlineSmall: CpTypography.h2,
      bodyLarge: CpTypography.body,
      bodySmall: CpTypography.small,
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(14)), borderSide: BorderSide.none),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: CpColors.cocoa,
        foregroundColor: CpColors.cream,
        shape: const StadiumBorder(),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
      ),
    ),
  );
}
