import 'package:flutter/material.dart';

import '../../core/theme/app_icons.dart';
import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';
import 'dashed_outline.dart';

/// Dashed square that takes a photo (Figma 16, 17, 23). Fills its parent.
class PhotoSlot extends StatelessWidget {
  const PhotoSlot({
    super.key,
    required this.label,
    required this.onTap,
    this.color,
    this.iconSize = AppSizes.iconM,
    this.dashLength = AppSizes.slotDashLength,
    this.radius = AppRadii.borderS,
    this.labelGap = AppSpacing.s4,
  });

  final String label;
  final VoidCallback? onTap;

  /// Neutral 50 by default.
  final Color? color;
  final double iconSize;
  final double dashLength;
  final double labelGap;
  final BorderRadius radius;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        child: Material(
          color: color ?? context.tokens.surfaceMuted,
          borderRadius: radius,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: CustomPaint(
              painter: DashedOutline(color: context.colors.outline, dash: dashLength, radius: radius),
              child: Center(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      AppIcon(AppIcons.camera, size: iconSize, color: context.colors.primary),
                      SizedBox(height: labelGap),
                      Text(
                        label,
                        textAlign: TextAlign.center,
                        style: context.textStyles.labelSmall?.copyWith(color: context.tokens.neutral),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      );
}
