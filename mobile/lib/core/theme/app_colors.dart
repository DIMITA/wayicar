import 'package:flutter/painting.dart';

/// Figma variables `couleur/*` (charte, node 42:84).
abstract final class AppColors {
  // couleur/marque
  static const vert50 = Color(0xFFE8F6EF);
  static const vert500 = Color(0xFF00984C);
  static const vert600 = Color(0xFF00803F);
  static const vert700 = Color(0xFF006633);
  static const nuit900 = Color(0xFF06192B);
  static const bleu50 = Color(0xFFE7F4F7);
  static const bleu500 = Color(0xFF0D93AE);
  static const bleu700 = Color(0xFF0A6F84);

  // couleur/neutre
  static const neutre0 = Color(0xFFFFFFFF);
  static const neutre50 = Color(0xFFF6F7F9);
  static const neutre100 = Color(0xFFEEF1F4);
  static const neutre200 = Color(0xFFE2E6EB);
  static const neutre300 = Color(0xFFC5CBD3);

  /// Inactive icons only, never text (charte).
  static const neutre400 = Color(0xFF8A909B);
  static const neutre500 = Color(0xFF5F6573);
  static const neutre700 = Color(0xFF344354);

  // couleur/etat
  static const alerte50 = Color(0xFFFEF3E2);
  static const alerte700 = Color(0xFFA15C07);
  static const erreur50 = Color(0xFFFDECEC);
  static const erreur700 = Color(0xFFC62828);

  // couleur/accent
  static const etoile = Color(0xFFF5A524);

  /// Shadow base colour: nuit-900 at the opacities used by `Ombre/*`.
  static const ombre4 = Color(0x0A06192B);
  static const ombre6 = Color(0x0F06192B);
  static const ombre10 = Color(0x1A06192B);

  /// White at 10 %: icon tile on the nuit-900 card (Figma 14).
  static const blanc10 = Color(0x1AFFFFFF);

  /// White at 92 %: round buttons laid on a photo (favourite, back).
  static const blanc92 = Color(0xEBFFFFFF);

  /// Nuit-900 at 45 %: scrim behind the gallery counter.
  static const nuit45 = Color(0x7306192B);

  /// Nuit-900 at 12 %: approximate area drawn on a map.
  static const nuit12 = Color(0x1F06192B);
}
