import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/router/open_location.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/state/cached_resource.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/offline_copy_note.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../payment_controllers.dart';
import '../widgets/payment_widgets.dart';

/// MFC-06E · Revenus et versements of the owner: what can be paid out, what
/// each booking waits for, and the payouts with their status. A held
/// payout says why (`blockers`) and leads to the fix.
class EarningsScreen extends ConsumerWidget {
  const EarningsScreen({super.key});

  Future<void> _refresh(BuildContext context, WidgetRef ref) => reportFailure(
    context,
    Future.wait([
      ref.read(payoutOverviewProvider.notifier).refresh(),
      ref.read(payoutsProvider.notifier).refresh(),
    ]).then((failures) => failures.nonNulls.firstOrNull),
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final overview = ref.watch(payoutOverviewProvider);
    final payouts = ref.watch(payoutsProvider);
    return Scaffold(
      appBar: const AppHeader(title: 'Revenus et versements'),
      body: switch (overview) {
        AsyncError(:final error) => ErrorView(
          message: error is AppFailure ? error.message : AppFailure.unknownMessage,
          onRetry: () => ref.invalidate(payoutOverviewProvider),
        ),
        AsyncData(value: final snapshot) => RefreshIndicator(
          onRefresh: () => _refresh(context, ref),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.screenMargin,
              AppSpacing.s16,
              AppSpacing.screenMargin,
              AppSpacing.s32,
            ),
            physics: const AlwaysScrollableScrollPhysics(),
            children: [
              if (snapshot.savedAt case final savedAt?) ...[OfflineCopyNote(savedAt: savedAt), AppSpacing.gap16],
              _Balance(overview: snapshot.value),
              if (snapshot.value.earnings.isNotEmpty) ...[
                AppSpacing.gap16,
                _Earnings(earnings: snapshot.value.earnings),
              ],
              AppSpacing.gap24,
              Text('Versements', style: context.textStyles.titleMedium),
              AppSpacing.gap12,
              ..._payouts(context, ref, payouts),
            ],
          ),
        ),
        _ => const LoadingView(),
      },
    );
  }

  List<Widget> _payouts(BuildContext context, WidgetRef ref, PagedState<Payout> state) => switch (state.items) {
    AsyncData(:final value) when value.isEmpty => [
      Text('Aucun versement pour le moment.', style: context.textStyles.bodyMedium),
    ],
    AsyncData(:final value) => [
      for (final payout in value) ...[
        PayoutCard(payout: payout, onTap: () => context.push(AppRoutes.payout(payout.id))),
        AppSpacing.gap12,
      ],
      if (state.hasMore)
        SecondaryButton(
          label: 'Afficher plus de versements',
          isLoading: state.loadingMore,
          onPressed: () => reportFailure(context, ref.read(payoutsProvider.notifier).loadMore()),
        ),
    ],
    AsyncError(:final error) => [FailureMessage(error is AppFailure ? error.message : AppFailure.unknownMessage)],
    _ => const [LoadingView()],
  };
}

class _Balance extends StatelessWidget {
  const _Balance({required this.overview});

  final PayoutOverview overview;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Solde',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AmountRow('Disponible pour le prochain versement', formatFcfa(overview.availableAmount), emphasised: true),
        if (overview.pendingAmount > 0) AmountRow('En attente', formatFcfa(overview.pendingAmount)),
        if (overview.openPayout case final payout?) ...[
          AppSpacing.gap8,
          Row(
            children: [
              Expanded(child: Text('Versement de ${formatFcfa(payout.amount)}', style: context.textStyles.bodyMedium)),
              StatusBadge(label: payout.status.label, tone: payout.status.tone),
            ],
          ),
        ],
        for (final blocker in overview.blockers) ...[
          AppSpacing.gap12,
          BlockerNote(blocker),
          AppSpacing.gap8,
          _BlockerAction(blocker),
        ],
        if (overview.blockers.isEmpty) ...[
          AppSpacing.gap8,
          Text(
            'Vos revenus vous sont versés automatiquement sur votre numéro Mobile Money après chaque location.',
            style: context.textStyles.bodySmall,
          ),
        ],
      ],
    ),
  );
}

class _BlockerAction extends StatelessWidget {
  const _BlockerAction(this.blocker);

  final PayoutBlocker blocker;

  @override
  Widget build(BuildContext context) => switch (blocker) {
    PayoutBlocker.accountMissing => PrimaryButton(
      label: 'Renseigner mes coordonnées',
      onPressed: () => context.push(AppRoutes.payoutAccount),
    ),
    PayoutBlocker.kycNotVerified => PrimaryButton(
      label: 'Vérifier mon identité',
      onPressed: () => context.push(AppRoutes.kyc),
    ),
    PayoutBlocker.unknown => const SizedBox.shrink(),
  };
}

class _Earnings extends StatelessWidget {
  const _Earnings({required this.earnings});

  final List<Earning> earnings;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Par réservation',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final earning in earnings)
          InkWell(
            onTap: () => context.openLocation(AppRoutes.booking(earning.bookingId)),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s8),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(earning.reference, style: context.textStyles.labelLarge),
                        Text(earningWaitLabel(earning.wait), style: context.textStyles.bodySmall),
                      ],
                    ),
                  ),
                  Text(formatFcfa(earning.balance), style: context.textStyles.labelLarge),
                ],
              ),
            ),
          ),
      ],
    ),
  );
}
