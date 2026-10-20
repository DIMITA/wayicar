import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// Figma « Puce »: outlined when off, brand tint and check when on.
class SelectableChip extends StatelessWidget {
  const SelectableChip({super.key, required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    final foreground = selected ? colors.onPrimaryContainer : colors.onSurface;
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? context.tokens.brandSoft : colors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderPlein,
          side: BorderSide(color: selected ? colors.primary : colors.outline),
        ),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: AppSizes.minTouchTarget),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (selected) ...[
                    Icon(Icons.check, size: AppSizes.iconS, color: foreground),
                    AppSpacing.gap4,
                  ],
                  Flexible(child: Text(label, style: context.textStyles.labelMedium?.copyWith(color: foreground))),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
