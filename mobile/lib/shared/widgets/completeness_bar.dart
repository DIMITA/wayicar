import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// Profile completeness as returned by GET /me (MFC-01B).
class CompletenessBar extends StatelessWidget {
  const CompletenessBar({super.key, required this.percent});

  final int percent;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Profil complété à $percent %', style: context.textStyles.labelMedium),
        AppSpacing.gap8,
        ClipRRect(
          borderRadius: AppRadii.borderPlein,
          child: LinearProgressIndicator(
            value: percent / 100,
            minHeight: AppSizes.progressBarHeight,
          ),
        ),
      ],
    );
  }
}
