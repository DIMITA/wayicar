import 'package:flutter/material.dart';
import 'colors.dart';

class CpSpacing {
  static const double base = 8;
  static const double inlineGap = 12;
  static const double stackGap = 16;
  static const double containerMargin = 20;
  static const double sectionPadding = 32;
}

class CpRadius {
  static const double sm = 8;
  static const double lg = 8;
  static const double xl = 12;
  static const double full = 999;
}

class CpShadows {
  /// box-shadow: 2px 2px 0 0 primary — esthétique "brutalist" des maquettes.
  static const List<BoxShadow> brutalist = [
    BoxShadow(color: CpColors.primary, offset: Offset(2, 2), blurRadius: 0),
  ];
}
