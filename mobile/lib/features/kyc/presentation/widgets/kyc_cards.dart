import 'package:flutter/material.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/icon_note.dart';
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
      // Strokes count in the width in Figma.
      child: Padding(
        padding: const EdgeInsets.all(AppSizes.borderWidth),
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
      ),
    );
  }

  /// A document waiting for submission can still be replaced.
  static bool _isEditable(DocumentProgress progress) =>
      progress != DocumentProgress.inReview && progress != DocumentProgress.accepted;
}

/// « Pièce d’identité », « Permis de conduire », « Selfie » (Figma 07b).
class _DocumentRow extends StatelessWidget {
  const _DocumentRow({required this.type, required this.progress, required this.hasDraft, required this.onTap});

  final KycDocumentType type;
  final DocumentProgress progress;
  final bool hasDraft;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Padding(
      padding: AppSpacing.screenPadding,
      child: Row(
        children: [
          _DocumentBadge(icon: iconFor(type), isDone: !progress.needsAction),
          AppSpacing.gap12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(type.label, style: context.textStyles.titleSmall),
                AppSpacing.gap2,
                Text(
                  hasDraft && progress.needsAction ? 'Brouillon enregistré sur ce téléphone' : hintFor(type),
                  style: context.textStyles.bodySmall,
                ),
              ],
            ),
          ),
          AppSpacing.gap12,
          _ProgressText(label: progressLabel(type, progress), progress: progress),
        ],
      ),
    ),
  );
}

/// « Statut » (Figma 07b): a green tick once the document is there.
class _DocumentBadge extends StatelessWidget {
  const _DocumentBadge({required this.icon, required this.isDone});

  final String icon;
  final bool isDone;

  @override
  Widget build(BuildContext context) => Container(
    width: AppSizes.documentBadge,
    height: AppSizes.documentBadge,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: isDone ? context.colors.primary : context.tokens.neutralSoft,
      shape: BoxShape.circle,
    ),
    child: AppIcon(isDone ? AppIcons.check : icon, color: isDone ? context.colors.onPrimary : context.colors.onSurface),
  );
}

class _ProgressText extends StatelessWidget {
  const _ProgressText({required this.label, required this.progress});

  final String label;
  final DocumentProgress progress;

  @override
  Widget build(BuildContext context) => switch (progress) {
    DocumentProgress.toAdd => Text(
      label,
      style: context.textStyles.labelMedium?.copyWith(color: context.colors.primary),
    ),
    // Expired or refused: not drawn in Figma.
    DocumentProgress.expired || DocumentProgress.toReplace => Text(
      label,
      style: context.textStyles.labelMedium?.copyWith(color: context.tokens.warning),
    ),
    _ => Text(label, style: context.textStyles.labelSmall?.copyWith(color: context.colors.onPrimaryContainer)),
  };
}

/// « Confidentialité » (Figma 07b).
class KycPrivacyNote extends StatelessWidget {
  const KycPrivacyNote({super.key});

  @override
  Widget build(BuildContext context) => IconNote(
        'Vos documents ne sont jamais montrés au propriétaire : il voit seulement « Conducteur vérifié ».',
        icon: AppIcons.shieldCheck,
        iconColor: context.colors.primary,
        iconSize: AppSizes.iconM,
        gap: AppSpacing.s10,
      );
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
