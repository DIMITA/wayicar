import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/menu_card.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../profile/presentation/current_user_controller.dart';

/// MFC-06 · « Paiements » of the profile: history and receipts for
/// everyone, the wallet, payouts and their Mobile Money number for owners.
class PaymentsHubScreen extends ConsumerWidget {
  const PaymentsHubScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isOwner = ref.watch(currentUserProvider.select((user) => user.value?.isOwner ?? false));
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Paiements'),
      body: ListView(
        padding: AppSpacing.screenPadding,
        children: [
          MenuCard(
            rows: [
              MenuRow(
                leading: const Icon(Icons.account_balance_wallet_outlined),
                label: 'Mon wallet',
                onTap: () => context.push(AppRoutes.wallet),
              ),
              MenuRow(
                leading: const MenuIcon(AppIcons.wallet),
                label: 'Historique des transactions',
                onTap: () => context.push(AppRoutes.transactions),
              ),
              MenuRow(
                leading: const Icon(Icons.receipt_long_outlined),
                label: 'Reçus et justificatifs',
                onTap: () => context.push(AppRoutes.receipts),
              ),
              MenuRow(
                leading: const Icon(Icons.request_quote_outlined),
                label: 'Factures',
                onTap: () => context.push(AppRoutes.invoices),
              ),
            ],
          ),
          if (isOwner) ...[
            AppSpacing.gap24,
            const SectionLabel('Propriétaire'),
            MenuCard(
              rows: [
                MenuRow(
                  leading: const Icon(Icons.payments_outlined),
                  label: 'Revenus et versements',
                  onTap: () => context.push(AppRoutes.earnings),
                ),
                MenuRow(
                  leading: const Icon(Icons.account_balance_wallet_outlined),
                  label: 'Coordonnées de versement',
                  onTap: () => context.push(AppRoutes.payoutAccount),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
