import 'package:flutter/material.dart';

import 'app_colors.dart';
import 'app_radii.dart';
import 'app_shadows.dart';
import 'app_sizes.dart';
import 'app_spacing.dart';
import 'app_typography.dart';

/// Tokens without a Material equivalent, reachable through `context.tokens`.
@immutable
class WayicarTokens extends ThemeExtension<WayicarTokens> {
  const WayicarTokens({
    required this.brandSoft,
    required this.info,
    required this.infoSoft,
    required this.warning,
    required this.warningSoft,
    required this.danger,
    required this.dangerSoft,
    required this.neutral,
    required this.neutralSoft,
    required this.star,
    required this.textMuted,
    required this.iconMuted,
    required this.divider,
    required this.surfaceMuted,
    required this.cardShadow,
    required this.floatingShadow,
    required this.bottomBarShadow,
    required this.price,
    required this.overline,
    required this.photoButton,
    required this.mapArea,
    required this.brandGradient,
    required this.online,
    required this.code,
  });

  final Color brandSoft;
  final Color info;
  final Color infoSoft;
  final Color warning;
  final Color warningSoft;
  final Color danger;
  final Color dangerSoft;

  /// Archived, draft: informative but inactive.
  final Color neutral;
  final Color neutralSoft;
  final Color star;
  final Color textMuted;

  /// Inactive icons and chevrons only, never text.
  final Color iconMuted;
  final Color divider;
  final Color surfaceMuted;
  final List<BoxShadow> cardShadow;
  final List<BoxShadow> floatingShadow;
  final List<BoxShadow> bottomBarShadow;
  final TextStyle price;
  final TextStyle overline;

  /// Behind a small print laid on a map.
  final Color photoButton;

  /// Approximate area drawn on a map.
  final Color mapArea;

  /// « En ligne » dot (Figma 13b).
  final Color online;

  /// Success disc (Figma 11).
  final Gradient brandGradient;

  /// A code to read out.
  final TextStyle code;

  static const light = WayicarTokens(
    brandSoft: AppColors.vert50,
    info: AppColors.bleu700,
    infoSoft: AppColors.bleu50,
    warning: AppColors.alerte700,
    warningSoft: AppColors.alerte50,
    danger: AppColors.erreur700,
    dangerSoft: AppColors.erreur50,
    neutral: AppColors.neutre700,
    neutralSoft: AppColors.neutre100,
    star: AppColors.etoile,
    textMuted: AppColors.neutre500,
    iconMuted: AppColors.neutre400,
    divider: AppColors.neutre200,
    surfaceMuted: AppColors.neutre50,
    cardShadow: AppShadows.carte,
    floatingShadow: AppShadows.flottant,
    bottomBarShadow: AppShadows.barreBasse,
    price: AppTypography.prix18,
    overline: AppTypography.surtitre11,
    photoButton: AppColors.blanc92,
    mapArea: AppColors.nuit12,
    brandGradient: AppColors.degradeMarque,
    online: AppColors.vert500,
    code: AppTypography.code20,
  );

  @override
  WayicarTokens copyWith() => this;

  @override
  WayicarTokens lerp(WayicarTokens? other, double t) => t < 0.5 ? this : (other ?? this);
}

extension WayicarTokensContext on BuildContext {
  WayicarTokens get tokens => Theme.of(this).extension<WayicarTokens>()!;
  TextTheme get textStyles => Theme.of(this).textTheme;
  ColorScheme get colors => Theme.of(this).colorScheme;
}

abstract final class AppTheme {
  static ThemeData light() {
    const colorScheme = ColorScheme(
      brightness: Brightness.light,
      primary: AppColors.vert600,
      onPrimary: AppColors.neutre0,
      primaryContainer: AppColors.vert50,
      onPrimaryContainer: AppColors.vert700,
      secondary: AppColors.bleu500,
      onSecondary: AppColors.neutre0,
      secondaryContainer: AppColors.bleu50,
      onSecondaryContainer: AppColors.bleu700,
      tertiary: AppColors.nuit900,
      onTertiary: AppColors.neutre0,
      error: AppColors.erreur700,
      onError: AppColors.neutre0,
      errorContainer: AppColors.erreur50,
      onErrorContainer: AppColors.erreur700,
      surface: AppColors.neutre0,
      onSurface: AppColors.nuit900,
      onSurfaceVariant: AppColors.neutre500,
      surfaceContainerLowest: AppColors.neutre0,
      surfaceContainerLow: AppColors.neutre50,
      surfaceContainer: AppColors.neutre50,
      surfaceContainerHigh: AppColors.neutre100,
      surfaceContainerHighest: AppColors.neutre100,
      outline: AppColors.neutre300,
      outlineVariant: AppColors.neutre200,
      shadow: AppColors.nuit900,
      inverseSurface: AppColors.nuit900,
      onInverseSurface: AppColors.neutre0,
    );

    const textTheme = TextTheme(
      displayLarge: AppTypography.display32,
      headlineMedium: AppTypography.h1,
      headlineSmall: AppTypography.h2,
      titleLarge: AppTypography.h2,
      titleMedium: AppTypography.h3,
      titleSmall: AppTypography.labelL,
      bodyLarge: AppTypography.corpsL,
      bodyMedium: AppTypography.corpsM,
      bodySmall: AppTypography.corpsS,
      labelLarge: AppTypography.labelL,
      labelMedium: AppTypography.labelM,
      labelSmall: AppTypography.labelS,
    );

    final buttonShape = WidgetStateProperty.all(
      const RoundedRectangleBorder(borderRadius: AppRadii.borderM),
    );
    const buttonSize = Size.fromHeight(AppSizes.buttonHeight);

    OutlineInputBorder border(Color color, [double width = AppSizes.borderWidth]) =>
        OutlineInputBorder(
          borderRadius: AppRadii.borderM,
          borderSide: BorderSide(color: color, width: width),
          // The label never cuts the border; Material would add this to the padding.
          gapPadding: 0,
        );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      textTheme: textTheme,
      fontFamily: AppTypography.inter,
      scaffoldBackgroundColor: AppColors.neutre0,
      extensions: const [WayicarTokens.light],
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.neutre0,
        foregroundColor: AppColors.nuit900,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        titleTextStyle: AppTypography.h3,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: ButtonStyle(
          minimumSize: WidgetStateProperty.all(buttonSize),
          shape: buttonShape,
          textStyle: WidgetStateProperty.all(AppTypography.labelL),
          backgroundColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.disabled)) return AppColors.neutre100;
            if (states.contains(WidgetState.pressed)) return AppColors.vert700;
            return AppColors.vert600;
          }),
          foregroundColor: WidgetStateProperty.resolveWith((states) =>
              states.contains(WidgetState.disabled) ? AppColors.neutre400 : AppColors.neutre0),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: ButtonStyle(
          minimumSize: WidgetStateProperty.all(buttonSize),
          shape: buttonShape,
          textStyle: WidgetStateProperty.all(AppTypography.labelL),
          foregroundColor: WidgetStateProperty.all(AppColors.nuit900),
          side: WidgetStateProperty.all(
            const BorderSide(color: AppColors.neutre300, width: AppSizes.borderWidth),
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: ButtonStyle(
          minimumSize: WidgetStateProperty.all(
            const Size(AppSizes.minTouchTarget, AppSizes.minTouchTarget),
          ),
          textStyle: WidgetStateProperty.all(AppTypography.labelL),
          foregroundColor: WidgetStateProperty.all(AppColors.vert600),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.neutre0,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.s16 + AppSizes.borderWidth,
          vertical: AppSizes.fieldVerticalPadding,
        ),
        hintStyle: AppTypography.corpsL.copyWith(color: AppColors.neutre500),
        labelStyle: AppTypography.labelM,
        floatingLabelBehavior: FloatingLabelBehavior.never,
        helperStyle: AppTypography.corpsS,
        errorStyle: AppTypography.corpsS.copyWith(color: AppColors.erreur700),
        errorMaxLines: 4,
        helperMaxLines: 3,
        border: border(AppColors.neutre300),
        enabledBorder: border(AppColors.neutre300),
        focusedBorder: border(AppColors.vert600, AppSizes.focusBorderWidth),
        errorBorder: border(AppColors.erreur700),
        focusedErrorBorder: border(AppColors.erreur700, AppSizes.focusBorderWidth),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected) ? AppColors.vert600 : AppColors.neutre0),
        side: const BorderSide(color: AppColors.neutre300, width: AppSizes.focusBorderWidth),
        shape: const RoundedRectangleBorder(borderRadius: AppRadii.borderS),
      ),
      switchTheme: SwitchThemeData(
        trackColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.disabled)) return AppColors.neutre200;
          return states.contains(WidgetState.selected) ? AppColors.vert600 : AppColors.neutre200;
        }),
        thumbColor: WidgetStateProperty.all(AppColors.neutre0),
        trackOutlineColor: WidgetStateProperty.all(AppColors.neutre0.withValues(alpha: 0)),
      ),
      dividerTheme: const DividerThemeData(
        color: AppColors.neutre200,
        thickness: AppSizes.borderWidth,
        space: AppSizes.borderWidth,
      ),
      listTileTheme: const ListTileThemeData(
        contentPadding: EdgeInsets.symmetric(horizontal: AppSpacing.s16),
        titleTextStyle: AppTypography.corpsL,
        subtitleTextStyle: AppTypography.corpsS,
        iconColor: AppColors.nuit900,
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: AppColors.vert600,
        linearTrackColor: AppColors.neutre100,
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: AppColors.nuit900,
        contentTextStyle: AppTypography.corpsM.copyWith(color: AppColors.neutre0),
        shape: const RoundedRectangleBorder(borderRadius: AppRadii.borderM),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: AppColors.neutre0,
        indicatorColor: AppColors.vert50,
        labelTextStyle: WidgetStateProperty.resolveWith((states) =>
            AppTypography.labelS.copyWith(
              color: states.contains(WidgetState.selected) ? AppColors.vert600 : AppColors.neutre500,
            )),
        iconTheme: WidgetStateProperty.resolveWith((states) => IconThemeData(
              color: states.contains(WidgetState.selected) ? AppColors.vert600 : AppColors.neutre500,
            )),
      ),
      cardTheme: const CardThemeData(
        color: AppColors.neutre0,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderL,
          side: BorderSide(color: AppColors.neutre200),
        ),
      ),
    );
  }
}
