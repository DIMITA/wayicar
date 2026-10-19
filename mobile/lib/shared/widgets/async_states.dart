import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_buttons.dart';

class LoadingView extends StatelessWidget {
  const LoadingView({super.key});

  @override
  Widget build(BuildContext context) =>
      const Center(child: CircularProgressIndicator(semanticsLabel: 'Chargement'));
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: AppSpacing.screenPadding,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(message, textAlign: TextAlign.center, style: context.textStyles.bodyLarge),
            AppSpacing.gap16,
            SecondaryButton(label: 'Réessayer', onPressed: onRetry),
          ],
        ),
      ),
    );
  }
}

/// Inline error under a form, announced to screen readers.
class FailureMessage extends StatelessWidget {
  const FailureMessage(this.message, {super.key});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      label: 'Erreur : $message',
      excludeSemantics: true,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
        decoration: BoxDecoration(
          color: context.tokens.dangerSoft,
          borderRadius: AppRadii.borderM,
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.error_outline, size: AppSizes.iconM, color: context.tokens.danger),
            AppSpacing.gap12,
            Expanded(
              child: Text(
                message,
                style: context.textStyles.bodySmall?.copyWith(color: context.tokens.danger),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Informational note (Figma 04 « Info », bleu-50 / bleu-700).
class InfoNote extends StatelessWidget {
  const InfoNote(this.message, {super.key, this.icon});

  final String message;
  final Widget? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
      decoration: BoxDecoration(color: context.tokens.infoSoft, borderRadius: AppRadii.borderM),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ?icon,
          if (icon != null) AppSpacing.gap12,
          Expanded(
            child: Text(
              message,
              style: context.textStyles.bodySmall?.copyWith(color: context.tokens.info),
            ),
          ),
        ],
      ),
    );
  }
}
