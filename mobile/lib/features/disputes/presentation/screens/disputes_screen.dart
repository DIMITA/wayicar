import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/dispute_models.dart';
import '../dispute_controllers.dart';

/// ECR-16 « Sinistres & litiges »: the cases of the user, or of one booking.
class DisputesScreen extends ConsumerWidget {
  const DisputesScreen({super.key, this.bookingId});

  final String? bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final disputes = ref.watch(myDisputesProvider(bookingId));
    return Scaffold(
      appBar: const AppHeader(title: 'Litiges'),
      body: switch (disputes) {
        AsyncValue(:final value?) => RefreshIndicator(
          onRefresh: () => ref.refresh(myDisputesProvider(bookingId).future),
          child: ListView(
            padding: const EdgeInsets.all(AppSpacing.screenMargin),
            children: [
              if (value.isEmpty)
                const InfoNote(
                  'Aucun litige. En cas de problème après une location, signalez-le depuis la réservation dans les 48 h qui suivent le retour.',
                ),
              for (final dispute in value) ...[_DisputeCard(dispute: dispute), AppSpacing.gap12],
            ],
          ),
        ),
        AsyncValue(:final error?) => ErrorView(
          message: error is AppFailure ? error.message : AppFailure.unknownMessage,
          onRetry: () => ref.invalidate(myDisputesProvider(bookingId)),
        ),
        _ => const LoadingView(),
      },
    );
  }
}

class _DisputeCard extends StatelessWidget {
  const _DisputeCard({required this.dispute});

  final DisputeSummary dispute;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: () => context.push(AppRoutes.dispute(dispute.id)),
    child: SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: AppSpacing.s8,
            runSpacing: AppSpacing.s8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(dispute.reference, style: context.textStyles.titleSmall),
              StatusBadge(label: dispute.status.label, tone: dispute.status.tone),
            ],
          ),
          AppSpacing.gap8,
          Text(dispute.categoryLabel, style: context.textStyles.bodyMedium),
          AppSpacing.gap4,
          Text(
            [
              if (dispute.bookingReference case final reference?) 'Réservation $reference',
              'ouvert le ${formatDay(dispute.createdAt.toLocal())}',
            ].join(' · '),
            style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
          ),
          if (dispute.can(DisputeUserAction.answerInfo) || dispute.can(DisputeUserAction.acceptDecision)) ...[
            AppSpacing.gap8,
            Text(
              'Une réponse de votre part est attendue.',
              style: context.textStyles.labelMedium?.copyWith(color: context.tokens.warning),
            ),
          ],
        ],
      ),
    ),
  );
}
