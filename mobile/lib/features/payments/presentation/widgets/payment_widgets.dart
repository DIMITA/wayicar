import 'package:flutter/material.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/outlined_tile.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../../domain/payment_rules.dart';

/// One line of the history: what, for which booking, how much, status.
class TransactionTile extends StatelessWidget {
  const TransactionTile({super.key, required this.transaction, required this.onTap});

  final PaymentTransaction transaction;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final item = transaction;
    return OutlinedTile(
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

/// A payout: amount, status, destination and why it waits or failed.
class PayoutCard extends StatelessWidget {
  const PayoutCard({super.key, required this.payout, this.onTap});

  final Payout payout;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => OutlinedTile(
    onTap: onTap,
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
          '${formatDateTime((payout.completedAt ?? payout.createdAt).toLocal())} · ${coveredBookingsLabel(payout.items.length)}',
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

/// « 1 réservation », « 3 réservations ».
String coveredBookingsLabel(int count) => count > 1 ? '$count réservations' : '1 réservation';

/// The bookings a payout covers, each leading to its booking.
class PayoutItemsList extends StatelessWidget {
  const PayoutItemsList({super.key, required this.items, this.onOpenBooking});

  final List<PayoutItem> items;
  final void Function(String bookingId)? onOpenBooking;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final item in items)
        InkWell(
          onTap: onOpenBooking == null || item.bookingId.isEmpty ? null : () => onOpenBooking!(item.bookingId),
          child: AmountRow(
            item.bookingReference == null ? 'Réservation sans référence' : 'Réservation ${item.bookingReference}',
            formatFcfa(item.amount),
          ),
        ),
      if (items.any((item) => item.amount < 0))
        Text('Un montant négatif est un remboursement déduit de ce versement.', style: context.textStyles.bodySmall),
    ],
  );
}
