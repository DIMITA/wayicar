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
import '../../../../shared/state/cached_resource.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/outlined_tile.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../domain/wallet.dart';
import '../wallet_controllers.dart';
import '../../../../core/config/public_config.dart';

/// MFC-06B · « Mon wallet »: balance, top-up, withdrawal, destination of the
/// refunds and payouts, history. Not drawn in Figma.
class WalletScreen extends ConsumerWidget {
  const WalletScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final config = ref.watch(publicConfigProvider);
    final wallet = ref.watch(walletProvider);
    final operations = ref.read(walletOperationsProvider.notifier);
    return Scaffold(
      appBar: const AppHeader(title: 'Mon wallet'),
      body: switch (wallet) {
        AsyncData(value: Snapshot(:final value)) => PagedListBody(
            state: ref.watch(walletOperationsProvider),
            emptyMessage: 'Vos opérations apparaîtront ici après votre premier rechargement.',
            loadMoreLabel: 'Afficher plus d’opérations',
            onRefresh: () => reportFailure(context, _refresh(ref)),
            onRetry: operations.refresh,
            onLoadMore: () => reportFailure(context, operations.loadMore()),
            header: [
              _BalanceCard(wallet: value, canTopUp: config.isOpen('walletTopUps')),
              AppSpacing.gap24,
              if (value.credits.isNotEmpty) ...[
                const SectionLabel('Avoirs'),
                for (final credit in value.credits) ...[_CreditTile(credit), AppSpacing.gap8],
                AppSpacing.gap16,
              ],
              _Destinations(wallet: value),
              if (config.isOpen('referrals')) ...[
                AppSpacing.gap8,
                SecondaryButton(
                  label: 'Parrainage et coupons',
                  onPressed: () => context.push(AppRoutes.referral),
                ),
              ],
              AppSpacing.gap24,
              const SectionLabel('Historique'),
            ],
            itemBuilder: (operation) => _OperationTile(operation),
          ),
        AsyncError(:final error) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(walletProvider),
          ),
        _ => const LoadingView(),
      },
    );
  }

  Future<AppFailure?> _refresh(WidgetRef ref) async {
    final failure = await ref.read(walletProvider.notifier).refresh();
    return await ref.read(walletOperationsProvider.notifier).refresh() ?? failure;
  }
}

class _BalanceCard extends StatelessWidget {
  const _BalanceCard({required this.wallet, required this.canTopUp});

  final Wallet wallet;
  final bool canTopUp;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AppSpacing.s16),
        decoration: BoxDecoration(color: context.tokens.surfaceMuted, borderRadius: AppRadii.borderL),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Solde disponible', textAlign: TextAlign.center, style: context.textStyles.bodySmall),
            AppSpacing.gap2,
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(formatFcfa(wallet.balance), style: context.textStyles.displayLarge),
            ),
            if (wallet.balance > wallet.withdrawable)
              Text(
                'dont ${formatFcfa(wallet.balance - wallet.withdrawable)} d’avoirs, à dépenser dans Wayicar',
                textAlign: TextAlign.center,
                style: context.textStyles.bodySmall,
              ),
            AppSpacing.gap16,
            if (wallet.isActive)
              Row(
                children: [
                  if (canTopUp) ...[
                    Expanded(
                      child: PrimaryButton(label: 'Recharger', onPressed: () => context.push(AppRoutes.walletTopUp)),
                    ),
                    AppSpacing.gap12,
                  ],
                  Expanded(
                    child: SecondaryButton(
                      label: 'Retirer',
                      onPressed: wallet.withdrawable == 0 ? null : () => context.push(AppRoutes.walletWithdrawal),
                    ),
                  ),
                ],
              )
            else
              InfoNote(
                'Wallet ${wallet.status.label.toLowerCase()}. '
                '${wallet.statusReason == null ? '' : '${wallet.statusReason}. '}'
                'Votre solde est conservé. Contactez le support pour en savoir plus.',
              ),
          ],
        ),
      );
}

class _CreditTile extends StatelessWidget {
  const _CreditTile(this.credit);

  final WalletCredit credit;

  @override
  Widget build(BuildContext context) => OutlinedTile(
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(credit.reason, style: context.textStyles.titleSmall),
                  Text(
                    switch (credit.expiresAt) {
                      final end? => 'À utiliser avant le ${formatDay(end.toLocal())}',
                      null => 'Sans date limite',
                    },
                    style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                  ),
                ],
              ),
            ),
            AppSpacing.gap12,
            Text(formatFcfa(credit.remaining), style: context.textStyles.labelLarge),
          ],
        ),
      );
}

class _Destinations extends ConsumerWidget {
  const _Destinations({required this.wallet});

  final Wallet wallet;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isOwner = ref.watch(currentUserProvider.select((user) => user.value?.isOwner ?? false));
    final controller = ref.read(walletProvider.notifier);
    return Column(
      children: [
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Recevoir mes remboursements ici'),
          subtitle: const Text('Tout de suite, au lieu de votre compte Mobile Money.'),
          value: wallet.refundToWallet,
          onChanged: wallet.isActive
              ? (value) => reportFailure(context, controller.choose(refundToWallet: value))
              : null,
        ),
        if (isOwner)
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Recevoir mes versements ici'),
            subtitle: const Text('Les revenus de vos locations arrivent sur ce wallet.'),
            value: wallet.payoutToWallet,
            onChanged: wallet.isActive
                ? (value) => reportFailure(context, controller.choose(payoutToWallet: value))
                : null,
          ),
      ],
    );
  }
}

class _OperationTile extends StatelessWidget {
  const _OperationTile(this.operation);

  final WalletOperation operation;

  @override
  Widget build(BuildContext context) => OutlinedTile(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(operation.label, style: context.textStyles.titleSmall),
                  if (operation.bookingReference case final reference?)
                    Text('Réservation $reference', style: context.textStyles.bodySmall),
                  Text(
                    formatDateTime(operation.createdAt.toLocal()),
                    style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                  ),
                ],
              ),
            ),
            AppSpacing.gap12,
            Text(
              '${operation.amount < 0 ? '−' : '+'}${formatFcfa(operation.amount.abs())}',
              style: context.textStyles.labelLarge,
            ),
          ],
        ),
      );
}
