import 'package:flutter/material.dart';

import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';

/// Small print with its icon (Figma 07b « Confidentialité », 08b « Rien à
/// payer », 09 « Sécurité »).
class IconNote extends StatelessWidget {
  const IconNote(
    this.text, {
    super.key,
    required this.icon,
    this.iconColor,
    this.iconSize = AppSizes.iconLine,
    this.gap = AppSpacing.s8,
    this.alignment = CrossAxisAlignment.start,
  });

  final String text;
  final String icon;
  final Color? iconColor;
  final double iconSize;
  final double gap;
  final CrossAxisAlignment alignment;

  @override
  Widget build(BuildContext context) => Row(
        crossAxisAlignment: alignment,
        children: [
          AppIcon(icon, size: iconSize, color: iconColor ?? context.tokens.textMuted),
          SizedBox(width: gap),
          Expanded(child: Text(text, style: context.textStyles.bodySmall)),
        ],
      );
}
