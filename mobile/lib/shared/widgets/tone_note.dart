import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../models/status_tone.dart';
import 'app_icon.dart';
import 'status_badge.dart';

/// « Note » (Figma 23, 24): icon and sentence on the soft colour of a tone.
class ToneNote extends StatelessWidget {
  const ToneNote(
    this.text, {
    super.key,
    required this.icon,
    required this.tone,
    this.alignment = CrossAxisAlignment.center,
  });

  final String text;
  final String icon;
  final StatusTone tone;
  final CrossAxisAlignment alignment;

  @override
  Widget build(BuildContext context) {
    final (background, foreground) = toneColors(context, tone);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s10),
      decoration: BoxDecoration(color: background, borderRadius: AppRadii.borderM),
      child: Row(
        crossAxisAlignment: alignment,
        children: [
          AppIcon(icon, size: AppSizes.iconLine, color: foreground),
          const SizedBox(width: AppSpacing.s10),
          Expanded(child: Text(text, style: context.textStyles.bodySmall?.copyWith(color: foreground))),
        ],
      ),
    );
  }
}
