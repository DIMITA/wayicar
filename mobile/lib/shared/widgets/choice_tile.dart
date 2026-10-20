import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// A choice in a list: a check circle and a label (no Radio deprecations,
/// same look everywhere).
class ChoiceTile extends StatelessWidget {
  const ChoiceTile({super.key, required this.label, required this.selected, required this.onTap, this.subtitle});

  final String label;
  final String? subtitle;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? context.tokens.brandSoft : colors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderM,
          side: BorderSide(color: selected ? colors.primary : context.tokens.divider),
        ),
        child: InkWell(
          customBorder: const RoundedRectangleBorder(borderRadius: AppRadii.borderM),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: AppSizes.minTouchTarget),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s8),
              child: Row(
                children: [
                  Icon(
                    selected ? Icons.check_circle : Icons.radio_button_unchecked,
                    size: AppSizes.iconM,
                    color: selected ? colors.primary : context.tokens.iconMuted,
                  ),
                  AppSpacing.gap12,
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(label, style: context.textStyles.labelLarge),
                        if (subtitle != null) Text(subtitle!, style: context.textStyles.bodySmall),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
