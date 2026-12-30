import 'package:flutter/widgets.dart';

/// Figma variables `espace/*` (base 4, mobile margins 16).
abstract final class AppSpacing {
  static const s2 = 2.0;
  static const s4 = 4.0;

  /// Raw gaps of Figma 06a and 06b (« Sélecteur de vue », « Marqueur prix »).
  static const s6 = 6.0;
  static const s10 = 10.0;
  static const s14 = 14.0;
  static const s8 = 8.0;
  static const s12 = 12.0;
  static const s16 = 16.0;
  static const s20 = 20.0;
  static const s24 = 24.0;

  // TODO(figma): 32 and 48 appear in the charte text but are not exposed as
  // variables by the API. Confirm before relying on them widely.
  static const s32 = 32.0;
  static const s48 = 48.0;

  static const screenMargin = s16;

  static const gap2 = SizedBox(width: s2, height: s2);
  static const gap4 = SizedBox(width: s4, height: s4);
  static const gap6 = SizedBox(width: s6, height: s6);
  static const gap8 = SizedBox(width: s8, height: s8);
  static const gap12 = SizedBox(width: s12, height: s12);
  static const gap16 = SizedBox(width: s16, height: s16);
  static const gap20 = SizedBox(width: s20, height: s20);
  static const gap24 = SizedBox(width: s24, height: s24);
  static const gap32 = SizedBox(width: s32, height: s32);

  static const screenPadding = EdgeInsets.all(screenMargin);
  static const screenHorizontal = EdgeInsets.symmetric(horizontal: screenMargin);
}
