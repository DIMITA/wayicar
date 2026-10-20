import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/chip_row.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_rules.dart';
import '../payment_controllers.dart';
import '../widgets/payment_widgets.dart';

/// MFC-06F · Historique des transactions: charges and refunds of the
/// renter, payouts of the owner, filtered by type and period. Readable
/// offline from the last copy.
class TransactionsScreen extends ConsumerWidget {
  const TransactionsScreen({super.key});

  static const _types = [
    (null, 'Toutes'),
    (TransactionType.charge, 'Paiements'),
    (TransactionType.refund, 'Remboursements'),
    (TransactionType.depositSettlement, 'Cautions'),
    (TransactionType.payout, 'Versements'),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(transactionsProvider);
    final filter = ref.watch(transactionFilterProvider);
    final isOwner = ref.watch(currentUserProvider.select((user) => user.value?.isOwner ?? false));
    final filters = ref.read(transactionFilterProvider.notifier);
    final controller = ref.read(transactionsProvider.notifier);
    return Scaffold(
      appBar: const AppHeader(title: 'Historique des transactions'),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ChipRow(
            children: [
              for (final (type, label) in _types)
                if (type != TransactionType.payout || isOwner)
                  SelectableChip(
                    label: label,
                    selected: filter.type == type,
                    onTap: () => filters.set(filter.copyWith(type: () => type)),
                  ),
            ],
          ),
          ChipRow(
            children: [
              for (final period in TransactionPeriod.values)
                SelectableChip(
                  label: period.label,
                  selected: filter.period == period,
                  onTap: () => filters.set(filter.copyWith(period: period)),
                ),
            ],
          ),
          Expanded(
            child: PagedListBody(
              state: state,
              emptyMessage: 'Aucune opération pour ces critères.',
              loadMoreLabel: 'Afficher plus d’opérations',
              onRefresh: () => reportFailure(context, controller.refresh()),
              onRetry: controller.refresh,
              onLoadMore: () => reportFailure(context, controller.loadMore()),
              itemBuilder: (item) =>
                  TransactionTile(transaction: item, onTap: () => context.push(AppRoutes.transaction(item.id))),
            ),
          ),
        ],
      ),
    );
  }
}
