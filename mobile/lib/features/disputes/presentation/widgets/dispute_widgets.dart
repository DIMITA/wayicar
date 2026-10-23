import 'package:flutter/material.dart';

import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../inspections/presentation/widgets/inspection_widgets.dart';
import '../../domain/dispute_models.dart';
import '../../domain/dispute_rules.dart';

/// Reference, status and what happens next.
class DisputeHeader extends StatelessWidget {
  const DisputeHeader({super.key, required this.dispute});

  final Dispute dispute;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Wrap(
        spacing: AppSpacing.s8,
        runSpacing: AppSpacing.s8,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(dispute.reference, style: context.textStyles.titleMedium),
          StatusBadge(label: dispute.status.label, tone: dispute.status.tone),
        ],
      ),
      AppSpacing.gap8,
      Text(dispute.categoryLabel, style: context.textStyles.labelLarge),
      if (dispute.bookingReference case final reference?)
        Text('Réservation $reference', style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted)),
      AppSpacing.gap12,
      Text(statusExplanation(dispute), style: context.textStyles.bodyMedium),
      AppSpacing.gap12,
      Text(dispute.description, style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted)),
    ],
  );
}

/// The decision and its money (MFC-11D), with the deadline to accept or contest it.
class DecisionSummary extends StatelessWidget {
  const DecisionSummary({super.key, required this.decision, required this.depositAmount});

  final DisputeDecision decision;
  final int depositAmount;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(decision.typeLabel, style: context.textStyles.titleSmall),
      AppSpacing.gap8,
      for (final line in decisionLines(decision, depositAmount: depositAmount)) AmountRow(line.label, line.amount),
      AppSpacing.gap8,
      Text('Motif : ${decision.reason}', style: context.textStyles.bodyMedium),
      if (decision.isFinal) ...[
        AppSpacing.gap8,
        Text(
          'Décision définitive, rendue après recours.',
          style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
        ),
      ],
    ],
  );
}

/// One piece of evidence: its photo when it is one, otherwise its type and status.
class EvidenceTile extends StatelessWidget {
  const EvidenceTile({super.key, required this.evidence, this.onRemove});

  final DisputeEvidence evidence;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final url = evidence.url;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ClipRRect(
          borderRadius: AppRadii.borderS,
          child: SizedBox.square(
            dimension: AppSizes.vehicleThumbnail,
            child: evidence.isImage && url != null
                ? PrivatePhoto(url: url, semanticLabel: evidence.title)
                : ColoredBox(
                    color: context.tokens.surfaceMuted,
                    child: Icon(_iconOf(evidence), color: context.tokens.iconMuted),
                  ),
          ),
        ),
        AppSpacing.gap12,
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(evidence.title, style: context.textStyles.labelLarge),
              AppSpacing.gap4,
              Text(
                evidence.linked
                    ? 'Jointe par Wayicar'
                    : '${evidence.mine ? 'Ajoutée par vous' : 'Ajoutée'} le ${formatDay(evidence.uploadedAt.toLocal())}',
                style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
              ),
              if (!evidence.linked) ...[
                AppSpacing.gap4,
                StatusBadge(label: evidence.status.label, tone: evidence.status.tone),
              ],
              if (evidence.rejectionReason case final reason?) ...[
                AppSpacing.gap4,
                Text(reason, style: context.textStyles.bodySmall),
              ],
            ],
          ),
        ),
        if (onRemove != null)
          IconButton(tooltip: 'Retirer la pièce', icon: const Icon(Icons.delete_outline), onPressed: onRemove),
      ],
    );
  }

  static IconData _iconOf(DisputeEvidence evidence) => switch (evidence.kind) {
    EvidenceKind.contract || EvidenceKind.document || EvidenceKind.insurance => Icons.description_outlined,
    EvidenceKind.inspection => Icons.fact_check_outlined,
    EvidenceKind.payment || EvidenceKind.receipt || EvidenceKind.invoice => Icons.receipt_long_outlined,
    EvidenceKind.video => Icons.videocam_outlined,
    _ => Icons.attach_file,
  };
}

/// A message of the case: mine on the right, the others on the left (Figma 13d « Bulle »).
class MessageBubble extends StatelessWidget {
  const MessageBubble({super.key, required this.message});

  final DisputeMessage message;

  @override
  Widget build(BuildContext context) {
    final mine = message.mine;
    final colors = context.colors;
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: AppSizes.chatBubbleTextWidth + AppSpacing.s16 * 2),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: mine ? colors.primary : (message.fromTeam ? context.tokens.infoSoft : context.tokens.surfaceMuted),
            borderRadius: AppRadii.borderL,
          ),
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.s12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  authorLabel(message),
                  style: context.textStyles.labelSmall?.copyWith(color: mine ? colors.onPrimary : null),
                ),
                AppSpacing.gap4,
                Text(
                  message.body,
                  style: context.textStyles.bodyMedium?.copyWith(color: mine ? colors.onPrimary : null),
                ),
                AppSpacing.gap4,
                Text(
                  formatDateTime(message.sentAt.toLocal()),
                  style: context.textStyles.bodySmall?.copyWith(
                    color: mine ? colors.onPrimary : context.tokens.textMuted,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The steps of the case, oldest first.
class DisputeTimeline extends StatelessWidget {
  const DisputeTimeline({super.key, required this.events});

  final List<DisputeEvent> events;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final event in events)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.only(top: AppSpacing.s4),
                child: Icon(Icons.circle, size: AppSizes.statusDot, color: context.colors.primary),
              ),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(timelineLabel(event.type), style: context.textStyles.bodyMedium),
                    Text(
                      formatDay(event.at.toLocal()),
                      style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
    ],
  );
}
