import 'package:flutter/painting.dart';

import 'app_colors.dart';

/// Figma effect styles `Ombre/*`. Figma "radius" is the blur radius.
abstract final class AppShadows {
  static const carte = [
    BoxShadow(color: AppColors.ombre6, offset: Offset(0, 2), blurRadius: 8),
    BoxShadow(color: AppColors.ombre4, blurRadius: 1),
  ];

  static const flottant = [
    BoxShadow(color: AppColors.ombre10, offset: Offset(0, 8), blurRadius: 24),
  ];

  static const barreBasse = [
    BoxShadow(color: AppColors.ombre6, offset: Offset(0, -4), blurRadius: 16),
  ];
}
