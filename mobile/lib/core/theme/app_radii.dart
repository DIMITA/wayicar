import 'package:flutter/painting.dart';

/// Figma variables `rayon/*`.
abstract final class AppRadii {
  static const s = 8.0;
  static const m = 12.0;
  static const l = 16.0;
  static const xl = 24.0;
  static const plein = 999.0;

  static const borderS = BorderRadius.all(Radius.circular(s));
  static const borderM = BorderRadius.all(Radius.circular(m));
  static const borderL = BorderRadius.all(Radius.circular(l));
  static const borderXl = BorderRadius.all(Radius.circular(xl));
  static const borderPlein = BorderRadius.all(Radius.circular(plein));
}
