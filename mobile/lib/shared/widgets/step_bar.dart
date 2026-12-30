import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// « Étape 1 sur 2 · Ce qui s’est passé » and its segments (Figma 16, 23).
class StepBar extends StatelessWidget {
  const StepBar({super.key, required this.step, required this.count, required this.label});

  /// Counted from 1.
  final int step;
  final int count;
  final String label;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Étape $step sur $count · $label', style: context.textStyles.labelSmall),
          AppSpacing.gap8,
          Row(
            spacing: AppSpacing.s4,
            children: [
              for (var index = 0; index < count; index++)
                Expanded(
                  child: Container(
                    height: AppSizes.stepBarHeight,
                    decoration: BoxDecoration(
                      color: index < step ? context.colors.primary : context.tokens.divider,
                      borderRadius: AppRadii.borderPlein,
                    ),
                  ),
                ),
            ],
          ),
        ],
      );
}
