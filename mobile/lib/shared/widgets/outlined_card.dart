import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// White card of 16 radius with its 1 px stroke (Figma 15, 19, 20).
class OutlinedCard extends StatelessWidget {
  const OutlinedCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(AppSpacing.s16),
  });

  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Material(
        color: context.colors.surface,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderL,
          side: BorderSide(color: context.tokens.divider),
        ),
        child: InkWell(
          onTap: onTap,
          child: Padding(
            // Strokes count in the size in Figma.
            padding: padding + const EdgeInsets.all(AppSizes.borderWidth),
            child: child,
          ),
        ),
      );
}
