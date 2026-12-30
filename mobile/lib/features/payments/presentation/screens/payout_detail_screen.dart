import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/router/open_location.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/payment_models.dart';
import '../payment_controllers.dart';
import '../widgets/payment_widgets.dart';

/// MFC-06E · one payout, read from its id (`GET /me/payouts/:id`): status,
/// destination, why it waits or failed, and each booking it covers.
class PayoutDetailScreen extends ConsumerWidget {
  const PayoutDetailScreen({super.key, required this.payoutId});

  final String payoutId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = payoutDetailProvider(payoutId);
    return Scaffold(
      appBar: const AppHeader(title: 'Versement'),
      body: SnapshotBody<Payout>(
        value: ref.watch(provider),
        onRefresh: () => ref.read(provider.notifier).refresh(),
        onRetry: () => ref.invalidate(provider),
        builder: (payout) => [
          PayoutCard(payout: payout),
          if (payout.items.isNotEmpty) ...[
            AppSpacing.gap16,
            SectionCard(
              title: coveredBookingsLabel(payout.items.length),
              child: PayoutItemsList(
                items: payout.items,
                onOpenBooking: (id) => context.openLocation(AppRoutes.booking(id)),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
