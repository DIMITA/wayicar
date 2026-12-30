import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/router/open_location.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../payment_controllers.dart';
import '../widgets/payment_widgets.dart';

/// MFC-06F · one operation of the history, read from its id
/// (`GET /me/payments/transactions/:id`): it opens the same from the list
/// or from a notification. Readable offline once opened.
class TransactionDetailScreen extends ConsumerWidget {
  const TransactionDetailScreen({super.key, required this.transactionId});

  final String transactionId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = transactionDetailProvider(transactionId);
    return Scaffold(
      appBar: const AppHeader(title: 'Détail de l’opération'),
      body: SnapshotBody<PaymentTransactionDetail>(
        value: ref.watch(provider),
        onRefresh: () => ref.read(provider.notifier).refresh(),
        onRetry: () => ref.invalidate(provider),
        builder: (detail) => [_Details(detail: detail)],
      ),
    );
  }
}

class _Details extends StatelessWidget {
  const _Details({required this.detail});

  final PaymentTransactionDetail detail;

  @override
  Widget build(BuildContext context) {
    final item = detail.transaction;
    final bookingId = item.bookingId;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          child: Column(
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
              if (detail.completedAt case final completedAt?)
                AmountRow('Terminée le', formatDateTime(completedAt.toLocal())),
              if (detail.reasonLabel case final reason?) AmountRow('Motif', reason),
              if (item.bookingReference case final reference?) AmountRow('Réservation', reference),
              if (item.phoneMasked case final phone?) AmountRow(operatorLabel(item.operator), phone),
              if (item.providerReference case final reference?) AmountRow('Référence de l’opération', reference),
            ],
          ),
        ),
        if (detail.lines.isNotEmpty) ...[
          AppSpacing.gap16,
          SectionCard(
            title: 'Détail',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [for (final line in detail.lines) AmountRow(line.kind.label, formatFcfa(line.amount))],
            ),
          ),
        ],
        if (detail.items.isNotEmpty) ...[
          AppSpacing.gap16,
          SectionCard(
            title: coveredBookingsLabel(detail.items.length),
            child: PayoutItemsList(
              items: detail.items,
              onOpenBooking: (id) => context.openLocation(AppRoutes.booking(id)),
            ),
          ),
        ],
        if (item.failureReason case final reason?) ...[AppSpacing.gap12, FailureMessage(reason)],
        if (item.state == TransactionState.failed && item.type.isIncoming) ...[
          AppSpacing.gap12,
          const InfoNote('Wayicar relance l’opération et vous prévient dès qu’elle aboutit.'),
        ],
        if (bookingId != null) ...[
          AppSpacing.gap16,
          SecondaryButton(
            label: 'Voir la réservation',
            onPressed: () => context.openLocation(AppRoutes.booking(bookingId)),
          ),
        ],
      ],
    );
  }
}
