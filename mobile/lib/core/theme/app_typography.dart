import 'package:flutter/painting.dart';

import 'app_colors.dart';

/// Figma text styles (charte, node 42:84). Figma letter-spacing is a
/// percentage of the size. It is always set: Material would add its own.
abstract final class AppTypography {
  static const poppins = 'Poppins';

  /// Inter 3.19, the version Figma renders: 4.x has other glyph widths and
  /// wraps the texts differently.
  static const inter = 'Inter';

  /// Only the banner of Figma 05 uses it.
  static const workSans = 'Work Sans';

  static const display32 = TextStyle(
    fontFamily: poppins,
    fontSize: 32,
    fontWeight: FontWeight.w600,
    height: 40 / 32,
    letterSpacing: 32 * -0.01,
    color: AppColors.nuit900,
  );

  static const h1 = TextStyle(
    fontFamily: poppins,
    fontSize: 24,
    fontWeight: FontWeight.w600,
    height: 32 / 24,
    letterSpacing: 24 * -0.005,
    color: AppColors.nuit900,
  );

  static const h2 = TextStyle(
    fontFamily: poppins,
    fontSize: 20,
    fontWeight: FontWeight.w600,
    height: 28 / 20,
    letterSpacing: 0,
    color: AppColors.nuit900,
  );

  static const h3 = TextStyle(
    fontFamily: poppins,
    fontSize: 17,
    fontWeight: FontWeight.w600,
    height: 24 / 17,
    letterSpacing: 0,
    color: AppColors.nuit900,
  );

  static const prix18 = TextStyle(
    fontFamily: poppins,
    fontSize: 18,
    fontWeight: FontWeight.w600,
    height: 24 / 18,
    letterSpacing: 0,
    color: AppColors.nuit900,
  );

  static const corpsL = TextStyle(
    fontFamily: inter,
    fontSize: 16,
    fontWeight: FontWeight.w400,
    height: 24 / 16,
    letterSpacing: 0,
    color: AppColors.nuit900,
  );

  static const corpsM = TextStyle(
    fontFamily: inter,
    fontSize: 15,
    fontWeight: FontWeight.w400,
    height: 22 / 15,
    letterSpacing: 0,
    color: AppColors.nuit900,
  );

  static const corpsS = TextStyle(
    fontFamily: inter,
    fontSize: 13,
    fontWeight: FontWeight.w400,
    height: 18 / 13,
    letterSpacing: 0,
    color: AppColors.neutre500,
  );

  static const labelL = TextStyle(
    fontFamily: inter,
    fontSize: 16,
    fontWeight: FontWeight.w600,
    height: 24 / 16,
    letterSpacing: 0,
    color: AppColors.nuit900,
  );

  static const labelM = TextStyle(
    fontFamily: inter,
    fontSize: 14,
    fontWeight: FontWeight.w600,
    height: 20 / 14,
    letterSpacing: 0,
    color: AppColors.nuit900,
  );

  static const labelS = TextStyle(
    fontFamily: inter,
    fontSize: 12,
    fontWeight: FontWeight.w500,
    height: 16 / 12,
    letterSpacing: 0,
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

  /// « WAY-4827 » (Figma 11).
  static const code20 = TextStyle(
    fontFamily: poppins,
    fontSize: 20,
    fontWeight: FontWeight.w600,
    height: 28 / 20,
    letterSpacing: 20 * 0.04,
    color: AppColors.nuit900,
  );

  /// Banner texts (Figma 05 « Cards »): line heights « normal ».
  static const banniereTitre = TextStyle(
    fontFamily: workSans,
    fontSize: 18,
    fontWeight: FontWeight.w700,
    letterSpacing: 0,
    color: AppColors.neutre0,
  );

  static const banniereTexte = TextStyle(
    fontFamily: workSans,
    fontSize: 14,
    fontWeight: FontWeight.w500,
    height: 1.4,
    letterSpacing: 0,
    color: AppColors.blanc90,
  );

  static const banniereBouton = TextStyle(
    fontFamily: workSans,
    fontSize: 16,
    fontWeight: FontWeight.w700,
    letterSpacing: 16 * 0.04,
    color: AppColors.grisBanniere,
  );
}
