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

  /// « Drapeau Bénin » (Figma 45:257).
  static const borderDrapeau = BorderRadius.all(Radius.circular(3));

  /// Page indicator (Figma 02 « Pagination »).
  static const borderPagination = BorderRadius.all(Radius.circular(4));

  /// Bar of the revenue chart (Figma 15) and mark of a legend (Figma 19).
  static const borderBarre = BorderRadius.all(Radius.circular(6));
  static const borderLegende = BorderRadius.all(Radius.circular(3));

  /// Operator logo (Figma 09).
  static const borderLogo = BorderRadius.all(Radius.circular(10));

  /// Text cursor (Figma 04 « Curseur »).
  static const borderCurseur = BorderRadius.all(Radius.circular(1));

  /// Chat bubbles (Figma 02 « Bulle reçue / envoyée »): 18 with a 4 tail.
  static const bulle = 18.0;
  static const bulleQueue = 4.0;

  static const bulleRecue = BorderRadius.only(
    topLeft: Radius.circular(bulle),
    topRight: Radius.circular(bulle),
    bottomRight: Radius.circular(bulle),
    bottomLeft: Radius.circular(bulleQueue),
  );

  static const bulleEnvoyee = BorderRadius.only(
    topLeft: Radius.circular(bulle),
    topRight: Radius.circular(bulle),
    bottomRight: Radius.circular(bulleQueue),
    bottomLeft: Radius.circular(bulle),
  );
}
