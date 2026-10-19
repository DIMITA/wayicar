import 'package:flutter/material.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../domain/kyc_document.dart';
import '../../domain/kyc_draft.dart';
import '../../domain/kyc_file.dart';
import '../kyc_presentation.dart';

/// Headline of the KYC hub: icon badge, title and explanation.
class KycStatusCard extends StatelessWidget {
  const KycStatusCard({super.key, required this.presentation});

  final KycStatusPresentation presentation;

  @override
  Widget build(BuildContext context) {
    final tone = presentation.tone;
    return Semantics(
      container: true,
      liveRegion: true,
      child: Container(
        padding: AppSpacing.screenPadding,
        decoration: BoxDecoration(
          color: context.colors.surface,
          borderRadius: AppRadii.borderL,
          border: Border.all(color: context.tokens.divider),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: AppSizes.statusBadge,
              height: AppSizes.statusBadge,
              decoration: BoxDecoration(color: tone.background(context), shape: BoxShape.circle),
              child: Icon(presentation.icon, color: tone.foreground(context), size: AppSizes.iconL),
            ),
            AppSpacing.gap12,
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(presentation.title, style: context.textStyles.titleMedium),
                  AppSpacing.gap4,
                  Text(presentation.message, style: context.textStyles.bodyMedium),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Coloured note: reviewer message, lock, appeal deadline.
class KycNote extends StatelessWidget {
  const KycNote({super.key, required this.tone, required this.message, this.title, this.icon});

  final KycTone tone;
  final String message;
  final String? title;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final color = tone.foreground(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
      decoration: BoxDecoration(color: tone.background(context), borderRadius: AppRadii.borderM),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon ?? Icons.info_outline, size: AppSizes.iconM, color: color),
          AppSpacing.gap12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (title != null) ...[
                  Text(title!, style: context.textStyles.labelLarge?.copyWith(color: color)),
                  AppSpacing.gap4,
                ],
                Text(message, style: context.textStyles.bodySmall?.copyWith(color: color)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Required documents with where each one stands.
class KycDocumentChecklist extends StatelessWidget {
  const KycDocumentChecklist({
    super.key,
    required this.file,
    required this.draft,
    required this.canEdit,
    required this.onOpen,
  });

  final KycFile file;
  final KycDraft draft;
  final bool canEdit;
  final ValueChanged<KycDocumentType> onOpen;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: context.colors.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadii.borderL,
        side: BorderSide(color: context.tokens.divider),
      ),
      child: Column(
        children: [
          for (final (index, type) in file.requiredDocuments.indexed) ...[
            if (index > 0) const Divider(),
            _DocumentRow(
              type: type,
              progress: file.progressOf(type),
              hasDraft: !draft.of(type).isEmpty,
              onTap: canEdit && _isEditable(file.progressOf(type)) ? () => onOpen(type) : null,
            ),
          ],
        ],
      ),
    );
  }

  /// A document waiting for submission can still be replaced.
  static bool _isEditable(DocumentProgress progress) =>
      progress != DocumentProgress.inReview && progress != DocumentProgress.accepted;
}

class _DocumentRow extends StatelessWidget {
  const _DocumentRow({
    required this.type,
    required this.progress,
    required this.hasDraft,
    required this.onTap,
  });

  final KycDocumentType type;
  final DocumentProgress progress;
  final bool hasDraft;
  final VoidCallback? onTap;

  KycTone get _tone => switch (progress) {
        DocumentProgress.toAdd => KycTone.info,
        DocumentProgress.expired || DocumentProgress.toReplace => KycTone.warning,
        DocumentProgress.ready || DocumentProgress.inReview => KycTone.info,
        DocumentProgress.accepted => KycTone.success,
      };

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: AppSizes.menuRowHeight),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
          child: Row(
            children: [
              Icon(iconFor(type), size: AppSizes.menuIcon, color: context.colors.onSurface),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(type.label, style: context.textStyles.bodyLarge),
                    if (hasDraft && progress.needsAction) ...[
                      AppSpacing.gap2,
                      Text(
                        'Brouillon enregistré sur ce téléphone',
                        style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                      ),
                    ],
                  ],
                ),
              ),
              AppSpacing.gap8,
              _ProgressChip(label: progress.label, tone: _tone),
              if (onTap != null) ...[
                AppSpacing.gap8,
                AppIcon(AppIcons.chevronRight, color: context.tokens.iconMuted),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _ProgressChip extends StatelessWidget {
  const _ProgressChip({required this.label, required this.tone});

  final String label;
  final KycTone tone;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s8, vertical: AppSpacing.s4),
      decoration: BoxDecoration(color: tone.background(context), borderRadius: AppRadii.borderPlein),
      child: Text(label, style: context.textStyles.labelSmall?.copyWith(color: tone.foreground(context))),
    );
  }
}

/// Short visual checklist shown before taking a photo.
class KycTips extends StatelessWidget {
  const KycTips({super.key, required this.tips});

  final List<(IconData, String)> tips;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (icon, tip) in tips)
          Padding(
            padding: const EdgeInsets.only(bottom: AppSpacing.s8),
            child: Row(
              children: [
                Icon(icon, size: AppSizes.iconM, color: context.colors.primary),
                AppSpacing.gap12,
                Expanded(child: Text(tip, style: context.textStyles.bodyMedium)),
              ],
            ),
          ),
      ],
    );
  }
}
