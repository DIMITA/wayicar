import 'package:flutter/painting.dart';

import 'app_colors.dart';

/// Figma text styles (charte, node 42:84). Figma letter-spacing for
/// « Surtitre » is 6 % of the size; the others are in pixels.
abstract final class AppTypography {
  static const poppins = 'Poppins';
  static const inter = 'Inter';

  static const display32 = TextStyle(
    fontFamily: poppins,
    fontSize: 32,
    fontWeight: FontWeight.w600,
    height: 40 / 32,
    letterSpacing: -1,
    color: AppColors.nuit900,
  );

  static const h1 = TextStyle(
    fontFamily: poppins,
    fontSize: 24,
    fontWeight: FontWeight.w600,
    height: 32 / 24,
    letterSpacing: -0.5,
    color: AppColors.nuit900,
  );

  static const h2 = TextStyle(
    fontFamily: poppins,
    fontSize: 20,
    fontWeight: FontWeight.w600,
    height: 28 / 20,
    color: AppColors.nuit900,
  );

  static const h3 = TextStyle(
    fontFamily: poppins,
    fontSize: 17,
    fontWeight: FontWeight.w600,
    height: 24 / 17,
    color: AppColors.nuit900,
  );

  static const prix18 = TextStyle(
    fontFamily: poppins,
    fontSize: 18,
    fontWeight: FontWeight.w600,
    height: 24 / 18,
    color: AppColors.nuit900,
  );

  static const corpsL = TextStyle(
    fontFamily: inter,
    fontSize: 16,
    fontWeight: FontWeight.w400,
    height: 24 / 16,
    color: AppColors.nuit900,
  );

  static const corpsM = TextStyle(
    fontFamily: inter,
    fontSize: 15,
    fontWeight: FontWeight.w400,
    height: 22 / 15,
    color: AppColors.nuit900,
  );

  static const corpsS = TextStyle(
    fontFamily: inter,
    fontSize: 13,
    fontWeight: FontWeight.w400,
    height: 18 / 13,
    color: AppColors.neutre500,
  );

  static const labelL = TextStyle(
    fontFamily: inter,
    fontSize: 16,
    fontWeight: FontWeight.w600,
    height: 24 / 16,
    color: AppColors.nuit900,
  );

  static const labelM = TextStyle(
    fontFamily: inter,
    fontSize: 14,
    fontWeight: FontWeight.w600,
    height: 20 / 14,
    color: AppColors.nuit900,
  );

  static const labelS = TextStyle(
    fontFamily: inter,
    fontSize: 12,
    fontWeight: FontWeight.w500,
    height: 16 / 12,
    color: AppColors.neutre500,
  );

  static const surtitre11 = TextStyle(
    fontFamily: inter,
    fontSize: 11,
    fontWeight: FontWeight.w600,
    height: 16 / 11,
    letterSpacing: 11 * 0.06,
    color: AppColors.neutre500,
  );
}
