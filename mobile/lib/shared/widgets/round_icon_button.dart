import 'package:flutter/material.dart';

import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';

/// Figma « Bouton icône » (40:19): 44 × 44, icon 20, white. Outlined on a
/// plain background, [floating] (shadow) on a photo or a map.
class RoundIconButton extends StatelessWidget {
  const RoundIconButton({
    super.key,
    required this.label,
    required this.icon,
    required this.onPressed,
    this.floating = false,
    this.toggled,
    this.child,
  });

  /// Accessible name, also the tooltip.
  final String label;
  final String icon;
  final VoidCallback? onPressed;
  final bool floating;

  /// For a button that is on or off (favourite).
  final bool? toggled;

  /// Replaces the tinted [icon].
  final Widget? child;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        toggled: toggled,
        label: label,
        excludeSemantics: true,
        onTap: onPressed,
        child: Tooltip(
          message: label,
          child: DecoratedBox(
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              boxShadow: floating ? context.tokens.cardShadow : null,
            ),
            child: Material(
              color: context.colors.surface,
              shape: CircleBorder(side: floating ? BorderSide.none : BorderSide(color: context.tokens.divider)),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: onPressed,
                child: SizedBox.square(
                  dimension: AppSizes.minTouchTarget,
                  child: Center(child: child ?? AppIcon(icon, color: context.colors.onSurface)),
                ),
              ),
            ),
          ),
        ),
      );
}
