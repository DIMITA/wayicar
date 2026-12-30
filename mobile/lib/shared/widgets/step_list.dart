import 'package:flutter/material.dart';

import '../../core/theme/app_icons.dart';
import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';

enum StepProgress { done, current, todo }

@immutable
class StepItem {
  const StepItem(this.label, this.progress, {this.detail});

  final String label;
  final StepProgress progress;
  final String? detail;
}

/// « Étapes » (Figma 08b, 10): where a request stands.
class StepList extends StatelessWidget {
  const StepList(this.steps, {super.key, this.alignment = CrossAxisAlignment.start}) : _isCard = false;

  /// White, outlined and tighter, on a grey screen (Figma 27).
  const StepList.card(this.steps, {super.key})
      : alignment = CrossAxisAlignment.start,
        _isCard = true;

  final List<StepItem> steps;

  /// Labels against their marker: top on 08b, centred on 10.
  final CrossAxisAlignment alignment;
  final bool _isCard;

  @override
  Widget build(BuildContext context) => Container(
        padding: AppSpacing.screenPadding,
        decoration: BoxDecoration(
          color: _isCard ? context.colors.surface : context.tokens.surfaceMuted,
          borderRadius: AppRadii.borderL,
          border: _isCard ? Border.all(color: context.tokens.divider) : null,
        ),
        child: Column(
          children: [
            for (final (index, step) in steps.indexed) ...[
              if (index > 0) SizedBox(height: _isCard ? AppSpacing.s14 : AppSpacing.s16),
              Row(
                crossAxisAlignment: alignment,
                children: [
                  _Marker(step.progress),
                  AppSpacing.gap12,
                  Expanded(child: _StepText(step)),
                ],
              ),
            ],
          ],
        ),
      );
}

class _StepText extends StatelessWidget {
  const _StepText(this.step);

  final StepItem step;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            step.label,
            style: switch (step.progress) {
              StepProgress.done => context.textStyles.bodyMedium,
              StepProgress.current => context.textStyles.labelMedium,
              StepProgress.todo => context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
            },
          ),
          if (step.detail case final detail?) ...[
            AppSpacing.gap2,
            Text(detail, style: context.textStyles.bodySmall),
          ],
        ],
      );
}

/// « Repère »: ticked, dotted or empty.
class _Marker extends StatelessWidget {
  const _Marker(this.progress);

  final StepProgress progress;

  @override
  Widget build(BuildContext context) {
    final brand = context.colors.primary;
    final isDone = progress == StepProgress.done;
    return Semantics(
      label: switch (progress) {
        StepProgress.done => 'Fait',
        StepProgress.current => 'En cours',
        StepProgress.todo => 'À venir',
      },
      child: Container(
        width: AppSizes.stepMarker,
        height: AppSizes.stepMarker,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: isDone ? brand : context.colors.surface,
          shape: BoxShape.circle,
          border: isDone
              ? null
              : Border.all(
                  color: progress == StepProgress.current ? brand : context.colors.outline,
                  width: AppSizes.focusBorderWidth,
                ),
        ),
        child: switch (progress) {
          StepProgress.done => AppIcon(AppIcons.check, size: AppSizes.iconXs, color: context.colors.onPrimary),
          StepProgress.current => _Dot(color: brand),
          StepProgress.todo => null,
        },
      ),
    );
  }
}

class _Dot extends StatelessWidget {
  const _Dot({required this.color});

  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        width: AppSizes.markerDot,
        height: AppSizes.markerDot,
        decoration: BoxDecoration(color: color, shape: BoxShape.circle),
      );
}

/// Round option marker (Figma « Option de paiement »).
class OptionMarker extends StatelessWidget {
  const OptionMarker({super.key, required this.selected});

  final bool selected;

  @override
  Widget build(BuildContext context) => Container(
        width: AppSizes.optionMarker,
        height: AppSizes.optionMarker,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected ? context.colors.primary : context.colors.surface,
          shape: BoxShape.circle,
          border: selected ? null : Border.all(color: context.colors.outline, width: AppSizes.focusBorderWidth),
        ),
        child: selected ? _Dot(color: context.colors.onPrimary) : null,
      );
}
