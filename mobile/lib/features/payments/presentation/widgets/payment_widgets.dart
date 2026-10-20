import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../bookings/presentation/widgets/booking_widgets.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../../domain/payment_rules.dart';
import '../payment_controllers.dart';

/// White rounded tile of a list, tappable when [onTap] is set.
class PaymentTile extends StatelessWidget {
  const PaymentTile({super.key, required this.child, this.onTap});

  final Widget child;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: context.colors.surface,
    clipBehavior: Clip.antiAlias,
    shape: RoundedRectangleBorder(
      borderRadius: AppRadii.borderL,
      side: BorderSide(color: context.tokens.divider),
    ),
    child: InkWell(
      onTap: onTap,
      child: Padding(padding: const EdgeInsets.all(AppSpacing.s12), child: child),
    ),
  );
}

/// A paged list with its offline note, empty text and « Afficher plus ».
class PagedListBody<T> extends StatelessWidget {
  const PagedListBody({
    super.key,
    required this.state,
    required this.itemBuilder,
    required this.emptyMessage,
    required this.onRefresh,
    required this.onRetry,
    required this.onLoadMore,
    required this.loadMoreLabel,
    this.header = const [],
  });

  final PagedState<T> state;
  final Widget Function(T item) itemBuilder;
  final String emptyMessage;
  final Future<void> Function() onRefresh;
  final VoidCallback onRetry;
  final VoidCallback onLoadMore;
  final String loadMoreLabel;
  final List<Widget> header;

  @override
  Widget build(BuildContext context) => switch (state.items) {
    AsyncData(:final value) => RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.screenMargin),
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          ...header,
          if (state.savedAt case final savedAt?) ...[OfflineCopyNote(savedAt: savedAt), AppSpacing.gap12],
          if (value.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s32),
              child: Text(emptyMessage, textAlign: TextAlign.center, style: context.textStyles.bodyLarge),
            ),
          for (final item in value) ...[itemBuilder(item), AppSpacing.gap12],
          if (state.hasMore) SecondaryButton(label: loadMoreLabel, isLoading: state.loadingMore, onPressed: onLoadMore),
        ],
      ),
    ),
    AsyncError(:final error) => ErrorView(
      message: error is AppFailure ? error.message : AppFailure.unknownMessage,
      onRetry: onRetry,
    ),
    _ => const LoadingView(),
  };
}

/// Runs [action] and shows its failure in a snack bar, if any.
Future<void> reportFailure(BuildContext context, Future<AppFailure?> action) async {
  final failure = await action;
  if (failure != null && context.mounted) showMessage(context, failure.message);
}

/// One line of the history: what, for which booking, how much, status.
class TransactionTile extends StatelessWidget {
  const TransactionTile({super.key, required this.transaction, required this.onTap});

  final PaymentTransaction transaction;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final item = transaction;
    return PaymentTile(
      onTap: onTap,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(item.type.label, style: context.textStyles.titleSmall),
                if (item.bookingReference case final reference?)
                  Text('Réservation $reference', style: context.textStyles.bodySmall),
                Text(
                  formatDateTime(item.occurredAt.toLocal()),
                  style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                ),
                AppSpacing.gap4,
                StatusBadge(label: item.statusLabel, tone: item.state.tone),
              ],
            ),
          ),
          AppSpacing.gap12,
          Text(signedAmountLabel(item.type, item.amount), style: context.textStyles.labelLarge),
        ],
      ),
    );
  }
}

/// Every field of a history item, with a link to its booking.
Future<void> showTransactionDetails(BuildContext context, PaymentTransaction transaction) => showModalBottomSheet<void>(
  context: context,
  showDragHandle: true,
  isScrollControlled: true,
  builder: (sheetContext) => SafeArea(
    child: SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s16),
      child: _TransactionDetails(
        transaction: transaction,
        onOpenBooking: transaction.bookingId == null
            ? null
            : () {
                Navigator.of(sheetContext).pop();
                context.push(AppRoutes.booking(transaction.bookingId!));
              },
      ),
    ),
  ),
);

class _TransactionDetails extends StatelessWidget {
  const _TransactionDetails({required this.transaction, required this.onOpenBooking});

  final PaymentTransaction transaction;
  final VoidCallback? onOpenBooking;

  @override
  Widget build(BuildContext context) {
    final item = transaction;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(item.type.label, style: context.textStyles.titleLarge),
        AppSpacing.gap8,
        Align(
          alignment: Alignment.centerLeft,
          child: StatusBadge(label: item.statusLabel, tone: item.state.tone),
        ),
        AppSpacing.gap12,
        AmountRow('Montant', formatFcfa(item.amount), emphasised: true),
        AmountRow('Date', formatDateTime(item.occurredAt.toLocal())),
        if (item.bookingReference case final reference?) AmountRow('Réservation', reference),
        if (item.phoneMasked case final phone?) AmountRow(operatorLabel(item.operator), phone),
        if (item.providerReference case final reference?) AmountRow('Référence de l’opération', reference),
        if (item.failureReason case final reason?) ...[AppSpacing.gap12, FailureMessage(reason)],
        if (item.state == TransactionState.failed && item.type.isIncoming) ...[
          AppSpacing.gap12,
          const InfoNote('Wayicar relance l’opération et vous prévient dès qu’elle aboutit.'),
        ],
        if (onOpenBooking != null) ...[
          AppSpacing.gap16,
          SecondaryButton(label: 'Voir la réservation', onPressed: onOpenBooking),
        ],
      ],
    );
  }
}

/// A payout: amount, status, destination and why it waits or failed.
class PayoutCard extends StatelessWidget {
  const PayoutCard({super.key, required this.payout});

  final Payout payout;

  @override
  Widget build(BuildContext context) => PaymentTile(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(child: Text(formatFcfa(payout.amount), style: context.textStyles.titleSmall)),
            StatusBadge(label: payout.status.label, tone: payout.status.tone),
          ],
        ),
        Text(
          '${formatDateTime((payout.completedAt ?? payout.createdAt).toLocal())} · '
          '${payout.items.length > 1 ? '${payout.items.length} réservations' : '1 réservation'}',
          style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
        ),
        if (payout.phoneMasked case final phone?)
          Text('${operatorLabel(payout.operator)}, $phone', style: context.textStyles.bodySmall),
        if (payout.status == PayoutStatus.held)
          for (final blocker in payout.blockers) ...[AppSpacing.gap8, BlockerNote(blocker)],
        if (payout.status == PayoutStatus.failed) ...[
          AppSpacing.gap8,
          FailureMessage(
            '${payout.failureReason ?? 'Le versement n’a pas abouti.'} '
            'Vérifiez vos coordonnées de versement : un nouvel essai part après leur modification.',
          ),
        ],
      ],
    ),
  );
}

/// Why a payout is held, and what to do.
class BlockerNote extends StatelessWidget {
  const BlockerNote(this.blocker, {super.key});

  final PayoutBlocker blocker;

  @override
  Widget build(BuildContext context) => InfoNote('${blocker.label}. ${blocker.guidance}');
}

/// A resource read with its offline copy: loading, error, or [builder]
/// under the « Données enregistrées le … » note, with pull to refresh.
class SnapshotBody<T> extends StatelessWidget {
  const SnapshotBody({
    super.key,
    required this.value,
    required this.onRefresh,
    required this.onRetry,
    required this.builder,
  });

  final AsyncValue<Snapshot<T>> value;
  final Future<AppFailure?> Function() onRefresh;
  final VoidCallback onRetry;
  final List<Widget> Function(T value) builder;

  @override
  Widget build(BuildContext context) => switch (value) {
    AsyncData(value: final snapshot) => RefreshIndicator(
      onRefresh: () => reportFailure(context, onRefresh()),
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
          ...builder(snapshot.value),
        ],
      ),
    ),
    AsyncError(:final error) => ErrorView(
      message: error is AppFailure ? error.message : AppFailure.unknownMessage,
      onRetry: onRetry,
    ),
    _ => const LoadingView(),
  };
}

/// Cards stacked with the screen spacing.
List<Widget> spacedCards(List<Widget> cards) => [
  for (var i = 0; i < cards.length; i++) ...[if (i > 0) AppSpacing.gap16, cards[i]],
];
