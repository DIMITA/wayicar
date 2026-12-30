import 'package:flutter/material.dart';

import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// « Bouton / Moyen » (Figma 12): 44 high, inside a card.
ButtonStyle _compactStyle(BuildContext context) => ButtonStyle(
      minimumSize: const WidgetStatePropertyAll(Size(double.infinity, AppSizes.minTouchTarget)),
      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
      textStyle: WidgetStatePropertyAll(context.textStyles.labelMedium),
    );

/// The single main action of a screen (Figma « Bouton / Principal »).
class PrimaryButton extends StatelessWidget {
  const PrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.isLoading = false,
    this.compact = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool isLoading;
  final bool compact;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: double.infinity,
        child: FilledButton(
          style: compact ? _compactStyle(context) : null,
          onPressed: isLoading ? null : onPressed,
          child: isLoading ? _Spinner(color: context.colors.onSurfaceVariant) : Text(label),
        ),
      );
}

/// Outlined alternative (Figma « Bouton / Secondaire »).
class SecondaryButton extends StatelessWidget {
  const SecondaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.isLoading = false,
    this.compact = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool isLoading;
  final bool compact;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: double.infinity,
        child: OutlinedButton(
          style: compact ? _compactStyle(context) : null,
          onPressed: isLoading ? null : onPressed,
          child: isLoading ? _Spinner(color: context.colors.onSurface) : Text(label),
        ),
      );
}

/// Text-only action in brand green (Figma « Bouton / Fantôme »).
class GhostButton extends StatelessWidget {
  const GhostButton({super.key, required this.label, required this.onPressed, this.expand = true});

  final String label;
  final VoidCallback? onPressed;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final button = TextButton(onPressed: onPressed, child: Text(label));
    if (!expand) return button;
    return SizedBox(
      width: double.infinity,
      height: AppSizes.buttonHeight,
      child: button,
    );
  }
}

/// Green text action laid in a text block (Figma 04 « Modifier le numéro »).
/// The 8 above and 16 below the 20 line belong to the touch target (44 high):
/// lay the next block 8 further down to get the 24 of Figma.
class InlineLink extends StatelessWidget {
  const InlineLink({super.key, required this.label, required this.onPressed});

  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onPressed,
          child: Padding(
            padding: const EdgeInsets.only(top: AppSpacing.s8, bottom: AppSpacing.s16),
            child: Text(label, style: context.textStyles.labelMedium?.copyWith(color: context.colors.primary)),
          ),
        ),
      );
}

/// Destructive action: never a filled button (Figma « Bouton / Danger »).
class DangerButton extends StatelessWidget {
  const DangerButton({super.key, required this.label, required this.onPressed, this.isLoading = false});

  final String label;
  final VoidCallback? onPressed;
  final bool isLoading;

  @override
  Widget build(BuildContext context) {
    final danger = context.tokens.danger;
    return SizedBox(
      width: double.infinity,
      child: OutlinedButton(
        style: OutlinedButton.styleFrom(
          foregroundColor: danger,
          side: BorderSide(color: danger, width: AppSizes.borderWidth),
        ),
        onPressed: isLoading ? null : onPressed,
        child: isLoading ? _Spinner(color: danger) : Text(label),
      ),
    );
  }
}

/// Destructive action without a border, in a card (Figma 12 « Annuler la
/// réservation »).
class DangerLink extends StatelessWidget {
  const DangerLink({super.key, required this.label, required this.onPressed});

  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: double.infinity,
        child: TextButton(
          style: _compactStyle(context).copyWith(foregroundColor: WidgetStatePropertyAll(context.tokens.danger)),
          onPressed: onPressed,
          child: Text(label),
        ),
      );
}

class _Spinner extends StatelessWidget {
  const _Spinner({required this.color});

  final Color color;

  @override
  Widget build(BuildContext context) => SizedBox.square(
        dimension: AppSizes.progressIndicatorSize,
        child: CircularProgressIndicator(
          strokeWidth: AppSizes.progressIndicatorStroke,
          color: color,
          semanticsLabel: 'Chargement',
        ),
      );
}
