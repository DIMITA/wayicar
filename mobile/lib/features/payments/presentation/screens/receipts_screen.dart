import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/outlined_tile.dart';
import '../payment_controllers.dart';

/// MFC-06G · Reçus et justificatifs: RP- (paiement), RR- (remboursement),
/// JV- (versement). Readable offline.
class ReceiptsScreen extends ConsumerWidget {
  const ReceiptsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final controller = ref.read(receiptsProvider.notifier);
    return Scaffold(
      appBar: const AppHeader(title: 'Reçus et justificatifs'),
      body: PagedListBody(
        state: ref.watch(receiptsProvider),
        emptyMessage: 'Vos reçus apparaîtront ici après votre premier paiement ou versement.',
        loadMoreLabel: 'Afficher plus de reçus',
        onRefresh: () => reportFailure(context, controller.refresh()),
        onRetry: controller.refresh,
        onLoadMore: () => reportFailure(context, controller.loadMore()),
        itemBuilder: (receipt) => OutlinedTile(
          onTap: () => context.push(AppRoutes.receipt(receipt.id)),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(receipt.type.label, style: context.textStyles.titleSmall),
                    Text(receipt.number, style: context.textStyles.bodySmall),
                    Text(
                      formatDay(receipt.issuedAt.toLocal()),
                      style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                    ),
                  ],
                ),
              ),
              Text(formatFcfa(receipt.amount), style: context.textStyles.labelLarge),
            ],
          ),
        ),
      ),
    );
  }
}
