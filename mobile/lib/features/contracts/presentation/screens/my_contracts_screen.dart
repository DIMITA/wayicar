import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../shared/widgets/chip_row.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../payments/presentation/widgets/payment_widgets.dart';
import '../../domain/contract_codes.dart';
import '../../domain/contract_rules.dart';
import '../contract_controllers.dart';
import '../widgets/contract_widgets.dart';

/// MFC-07E · « Mes contrats »: contracts and amendments in force, as renter
/// or owner, filtered by kind and status. Readable offline from the last
/// copy of each filter.
class MyContractsScreen extends ConsumerWidget {
  const MyContractsScreen({super.key});

  static const _kinds = [(null, 'Tous'), (ContractKind.contract, 'Contrats'), (ContractKind.amendment, 'Avenants')];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(myContractsProvider);
    final filter = ref.watch(contractListFilterProvider);
    final filters = ref.read(contractListFilterProvider.notifier);
    final controller = ref.read(myContractsProvider.notifier);
    return Scaffold(
      appBar: const AppHeader(title: 'Mes contrats'),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ChipRow(
            children: [
              for (final (kind, label) in _kinds)
                SelectableChip(
                  label: label,
                  selected: filter.kind == kind,
                  onTap: () => filters.set(filter.copyWith(kind: () => kind)),
                ),
            ],
          ),
          ChipRow(
            children: [
              for (final group in ContractStatusGroup.values)
                SelectableChip(
                  label: group.label,
                  selected: filter.group == group,
                  onTap: () => filters.set(filter.copyWith(group: group)),
                ),
            ],
          ),
          Expanded(
            child: PagedListBody(
              state: state,
              emptyMessage: 'Aucun contrat pour ces critères.',
              loadMoreLabel: 'Afficher plus de contrats',
              onRefresh: () => reportFailure(context, controller.refresh()),
              onRetry: controller.refresh,
              onLoadMore: () => reportFailure(context, controller.loadMore()),
              itemBuilder: (item) => ContractDocumentTile(
                document: item,
                showBooking: true,
                onTap: () => context.push(AppRoutes.contractDocument(item.id)),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
