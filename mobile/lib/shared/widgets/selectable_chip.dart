import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// Figma « Puce » (39:56): 40 high, outlined when off, night blue when on.
class SelectableChip extends StatelessWidget {
  const SelectableChip({super.key, required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? colors.inverseSurface : colors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderPlein,
          side: selected ? BorderSide.none : BorderSide(color: context.tokens.divider),
        ),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: AppSizes.chipHeight),
            child: Padding(
              // The outline adds to the width (Figma: strokes in layout).
              padding: EdgeInsets.symmetric(
                horizontal: AppSpacing.s16 + (selected ? 0 : AppSizes.borderWidth),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Flexible(
                    child: Text(
                      label,
                      style: context.textStyles.labelMedium?.copyWith(
                        color: selected ? colors.onInverseSurface : colors.onSurface,
                      ),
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
