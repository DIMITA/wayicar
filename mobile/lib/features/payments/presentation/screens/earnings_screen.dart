import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/router/open_location.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/state/cached_resource.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/icon_note.dart';
import '../../../../shared/widgets/offline_copy_note.dart';
import '../../../../shared/widgets/outlined_card.dart';
import '../../../bookings/presentation/owner_bookings_provider.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../../domain/payment_operator.dart';
import '../../domain/payment_rules.dart';
import '../payment_controllers.dart';
import '../payment_operators_controller.dart';
import '../widgets/payment_option_tile.dart';
import '../widgets/payment_widgets.dart';
import '../widgets/payout_rows.dart';

/// Figma 20 · Versements (MFC-06E): the next payout, where it goes, and what
/// was paid. A held payout says why (`blockers`) and leads to the fix.
class EarningsScreen extends ConsumerWidget {
  const EarningsScreen({super.key});

  Future<void> _refresh(BuildContext context, WidgetRef ref) {
    ref.invalidate(ownerBookingsProvider);
    return reportFailure(
      context,
      Future.wait([
        ref.read(payoutOverviewProvider.notifier).refresh(),
        ref.read(payoutsProvider.notifier).refresh(),
      ]).then((failures) => failures.nonNulls.firstOrNull),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final overview = ref.watch(payoutOverviewProvider);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: AppHeader(title: 'Versements', backgroundColor: context.tokens.surfaceMuted),
      body: switch (overview) {
        AsyncError(:final error) => ErrorView(
          message: error is AppFailure ? error.message : AppFailure.unknownMessage,
          onRetry: () => ref.invalidate(payoutOverviewProvider),
        ),
        AsyncData(value: final snapshot) => RefreshIndicator(
          onRefresh: () => _refresh(context, ref),
          child: _Content(snapshot: snapshot),
        ),
        _ => const LoadingView(),
      },
    );
  }
}

class _Content extends ConsumerWidget {
  const _Content({required this.snapshot});

  final Snapshot<PayoutOverview> snapshot;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final overview = snapshot.value;
    final account = ref.watch(payoutAccountProvider).value?.value;
    final operators = ref.watch(paymentOperatorsProvider).value ?? PaymentOperator.fallback;
    final payouts = ref.watch(payoutsProvider);
    return ListView(
      padding: EdgeInsets.fromLTRB(
        AppSpacing.screenMargin,
        AppSpacing.s8,
        AppSpacing.screenMargin,
        AppSpacing.s24 + MediaQuery.paddingOf(context).bottom,
      ),
      physics: const AlwaysScrollableScrollPhysics(),
      children: [
        if (snapshot.savedAt case final savedAt?) ...[OfflineCopyNote(savedAt: savedAt), AppSpacing.gap16],
        _NextPayout(
          overview: overview,
          operator: account == null ? null : operatorLabel(account.operator, operators),
        ),
        AppSpacing.gap16,
        for (final blocker in overview.blockers) ...[
          BlockerNote(blocker),
          AppSpacing.gap8,
          _BlockerAction(blocker),
          AppSpacing.gap16,
        ],
        if (account != null) ...[_Account(account: account, operators: operators), AppSpacing.gap16],
        const IconNote(
          'Commission Wayicar : au taux fixé à la réservation, '
          'retenue par notre partenaire de paiement avant chaque versement.',
          icon: AppIcons.info,
        ),
        AppSpacing.gap16,
        Text('Historique', style: context.textStyles.titleMedium),
        AppSpacing.gap16,
        ..._history(context, ref, payouts, operators),
      ],
    );
  }

  List<Widget> _history(BuildContext context, WidgetRef ref, PagedState<Payout> state, List<PaymentOperator> operators) {
    final bookings = ref.watch(ownerBookingsProvider).value;
    final rows = [
      for (final earning in snapshot.value.earnings)
        EarningRow(
          earning: earning,
          booking: bookings?.byId(earning.bookingId),
          onTap: () => context.openLocation(AppRoutes.booking(earning.bookingId)),
        ),
      for (final payout in state.items.value ?? const <Payout>[])
        PayoutRow(
          payout: payout,
          operators: operators,
          booking: payout.items.length == 1 ? bookings?.byId(payout.items.single.bookingId) : null,
          onTap: () => context.push(AppRoutes.payout(payout.id)),
        ),
    ];
    return [
      if (rows.isNotEmpty)
        OutlinedCard(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              for (final (index, row) in rows.indexed) ...[if (index > 0) const Divider(), row],
            ],
          ),
        )
      else if (state.items.hasValue)
        Text('Aucun versement pour le moment.', style: context.textStyles.bodyMedium),
      if (state.items case AsyncError(:final error))
        FailureMessage(error is AppFailure ? error.message : AppFailure.unknownMessage),
      if (state.items.isLoading && !state.items.hasValue) const LoadingView(),
      if (state.hasMore) ...[
        AppSpacing.gap12,
        SecondaryButton(
          label: 'Afficher plus de versements',
          isLoading: state.loadingMore,
          onPressed: () => reportFailure(context, ref.read(payoutsProvider.notifier).loadMore()),
        ),
      ],
    ];
  }
}

class _NextPayout extends StatelessWidget {
  const _NextPayout({required this.overview, required this.operator});

  final PayoutOverview overview;

  /// Null: no payout account yet.
  final String? operator;

  /// The API gives no date: the delay after the rental is a setting (D-091).
  String get _explanation {
    if (overview.availableAmount <= 0 && overview.pendingAmount <= 0) {
      return 'Vos revenus apparaissent ici dès la fin d’une location.';
    }
    final target = operator == null ? '' : ' sur $operator';
    if (overview.availableAmount > 0 && overview.pendingAmount > 0) {
      return 'Envoyé$target par notre partenaire de paiement. '
          '${formatFcfa(overview.pendingAmount)} suivront après la fin des autres locations.';
    }
    return 'Envoyé$target par notre partenaire de paiement, '
        'une fois la location terminée et le délai de sécurité écoulé.';
  }

  @override
  Widget build(BuildContext context) {
    final amount = overview.availableAmount > 0 ? overview.availableAmount : overview.pendingAmount;
    final muted = context.colors.outline;
    return Container(
      padding: const EdgeInsets.all(AppSpacing.s20),
      decoration: BoxDecoration(color: context.colors.inverseSurface, borderRadius: AppRadii.borderL),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Prochain versement', style: context.textStyles.bodySmall?.copyWith(color: muted)),
          AppSpacing.gap4,
          Text(
            formatFcfa(amount),
            style: context.textStyles.displayLarge?.copyWith(color: context.colors.onInverseSurface),
          ),
          AppSpacing.gap4,
          Text(_explanation, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.brandSoft)),
        ],
      ),
    );
  }
}

class _Account extends StatelessWidget {
  const _Account({required this.account, required this.operators});

  final PayoutAccount account;
  final List<PaymentOperator> operators;

  @override
  Widget build(BuildContext context) {
    final label = operatorLabel(account.operator, operators);
    return OutlinedCard(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
      onTap: () => context.push(AppRoutes.payoutAccount),
      child: Row(
        children: [
          OperatorLogo(PaymentOperator(account.operator, label)),
          AppSpacing.gap12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: context.textStyles.titleSmall),
                AppSpacing.gap2,
                Text(nationalMaskedNumber(account.phoneMasked), style: context.textStyles.bodySmall),
              ],
            ),
          ),
          AppSpacing.gap12,
          Text('Modifier', style: context.textStyles.labelMedium?.copyWith(color: context.colors.primary)),
        ],
      ),
    );
  }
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
    PayoutBlocker.riskRefused || PayoutBlocker.unknown => const SizedBox.shrink(),
  };
}
