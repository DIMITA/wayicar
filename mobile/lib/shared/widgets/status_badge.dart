import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../models/status_tone.dart';

/// Figma « Badge statut »: soft pill, coloured dot and label. Colour is never
/// the only signal: the label always names the status.
class StatusBadge extends StatelessWidget {
  const StatusBadge({super.key, required this.label, required this.tone});

  final String label;
  final StatusTone tone;

  @override
  Widget build(BuildContext context) {
    final (background, foreground) = toneColors(context, tone);
    return Container(
      padding: const EdgeInsets.fromLTRB(AppSpacing.s8, AppSpacing.s4, AppSpacing.s12, AppSpacing.s4),
      decoration: BoxDecoration(color: background, borderRadius: AppRadii.borderPlein),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: AppSizes.statusDot,
            height: AppSizes.statusDot,
            decoration: BoxDecoration(color: foreground, shape: BoxShape.circle),
          ),
          AppSpacing.gap6,
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: context.textStyles.labelSmall?.copyWith(color: foreground),
            ),
          ),
        ],
      ),
    );
  }
}

/// (background, foreground) of a [tone].
(Color, Color) toneColors(BuildContext context, StatusTone tone) {
  final tokens = context.tokens;
  return switch (tone) {
    StatusTone.success => (tokens.brandSoft, context.colors.onPrimaryContainer),
    StatusTone.warning => (tokens.warningSoft, tokens.warning),
    StatusTone.info => (tokens.infoSoft, tokens.info),
    StatusTone.neutral => (tokens.neutralSoft, tokens.neutral),
    StatusTone.danger => (tokens.dangerSoft, tokens.danger),
  };
}
