import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/network/result.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/state/cached_resource.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/summary_rows.dart';
import '../../data/payments_providers.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_operator.dart';
import '../../domain/wallet.dart';
import '../payment_operators_controller.dart';
import '../payment_window.dart';
import '../wallet_controllers.dart';
import '../widgets/payment_option_tile.dart';

/// MFC-06B · Recharger or Retirer: an amount, an operator, then the result.
/// Not drawn in Figma: built with the blocks of screen 09.
class WalletTransferScreen extends ConsumerStatefulWidget {
  const WalletTransferScreen.topUp({super.key}) : isTopUp = true;

  const WalletTransferScreen.withdrawal({super.key}) : isTopUp = false;

  final bool isTopUp;

  @override
  ConsumerState<WalletTransferScreen> createState() => _WalletTransferScreenState();
}

class _WalletTransferScreenState extends ConsumerState<WalletTransferScreen> {
  final _amount = TextEditingController();
  PaymentOperator? _chosen;
  String? _amountError;
  AppFailure? _failure;
  bool _busy = false;
  WalletTopUp? _topUp;
  ({String title, String message})? _done;
  Timer? _poll;

  @override
  void dispose() {
    _poll?.cancel();
    _amount.dispose();
    super.dispose();
  }

  String? _errorOf(int? amount, Wallet wallet) {
    final limits = wallet.limits;
    if (widget.isTopUp) {
      final valid = amount != null && amount >= limits.minTopUp && amount <= limits.maxTopUp;
      return valid
          ? null
          : 'Indiquez un montant entre ${formatFcfa(limits.minTopUp)} et ${formatFcfa(limits.maxTopUp)}.';
    }
    if (amount == null || amount < limits.minWithdrawal) {
      return 'Indiquez un montant d’au moins ${formatFcfa(limits.minWithdrawal)}.';
    }
    return amount > wallet.withdrawable ? 'Vous pouvez retirer ${formatFcfa(wallet.withdrawable)} au plus.' : null;
  }

  Future<void> _submit(Wallet wallet, PaymentOperator operator) async {
    final amount = int.tryParse(_amount.text.replaceAll(RegExp(r'\s'), ''));
    final error = _errorOf(amount, wallet);
    setState(() {
      _amountError = error;
      _failure = null;
      _busy = error == null;
    });
    if (error != null) return;
    await (widget.isTopUp ? _startTopUp(amount!, operator) : _withdraw(amount!, operator));
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _withdraw(int amount, PaymentOperator operator) async {
    final result = await ref.read(walletRepositoryProvider).withdraw(amount: amount, operator: operator.code);
    if (!mounted) return;
    switch (result) {
      case Success(value: final phone):
        _finish('Retrait en route', '${formatFcfa(amount)} sont envoyés au $phone. Nous vous prévenons à l’arrivée.');
      case Failure(:final failure):
        setState(() => _failure = failure);
    }
  }

  Future<void> _startTopUp(int amount, PaymentOperator operator) async {
    final result = await ref.read(walletRepositoryProvider).topUp(amount: amount, operator: operator.code);
    if (!mounted) return;
    if (!_apply(result)) return;
    _poll = Timer.periodic(ref.read(topUpPollIntervalProvider), (_) => _check());
    if (_topUp?.checkout != null) await _openWindow();
  }

  Future<void> _check() async {
    final topUp = _topUp;
    if (topUp == null) return;
    final result = await ref.read(walletRepositoryProvider).topUpStatus(topUp.id);
    // A failed check is tried again at the next tick.
    if (mounted && result is Success<WalletTopUp>) _apply(result);
  }

  Future<void> _openWindow() async {
    final topUp = _topUp;
    final checkout = topUp?.checkout;
    if (topUp == null || checkout == null) return;
    // The screen may be gone when the user comes back: a payment made is still sent to the API.
    final wallets = ref.read(walletRepositoryProvider);
    final transactionId = await ref.read(paymentWindowProvider)(context, checkout);
    if (transactionId == null) return;
    final result = await wallets.confirmTopUp(topUp.id, transactionId);
    if (mounted && result is Success<WalletTopUp>) _apply(result);
  }

  /// Whether the top-up is still waiting.
  bool _apply(Result<WalletTopUp> result) {
    switch (result) {
      case Failure(:final failure):
        setState(() => _failure = failure);
        return false;
      case Success(:final value) when value.isPending:
        setState(() => _topUp = value);
        return true;
      case Success(:final value) when value.status == ChargeStatus.succeeded:
        _finish('Wallet rechargé', '${formatFcfa(value.amount)} sont disponibles sur votre wallet.');
        return false;
      case Success():
        _poll?.cancel();
        setState(() {
          _topUp = null;
          _failure = const AppFailure(
            code: 'TOP_UP_FAILED',
            message: 'Le rechargement n’a pas abouti. Rien n’a été crédité : vous pouvez réessayer.',
          );
        });
        return false;
    }
  }

  void _finish(String title, String message) {
    _poll?.cancel();
    unawaited(ref.read(walletProvider.notifier).reload());
    setState(() {
      _topUp = null;
      _done = (title: title, message: message);
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppHeader(title: widget.isTopUp ? 'Recharger mon wallet' : 'Retirer de l’argent'),
        body: switch (ref.watch(walletProvider)) {
          _ when _done != null => _Result(
              title: _done!.title,
              message: _done!.message,
              actions: [PrimaryButton(label: 'Revenir au wallet', onPressed: () => context.pop())],
            ),
          _ when _topUp != null => _Result(
              title: _topUp!.checkout == null ? 'Validez sur votre téléphone' : 'Terminez votre paiement',
              message: _topUp!.checkout == null
                  ? 'Une demande de ${formatFcfa(_topUp!.amount)} a été envoyée. Confirmez avec votre code secret.'
                  : 'Payez ${formatFcfa(_topUp!.amount)} dans la fenêtre sécurisée de notre partenaire de paiement.',
              loading: true,
              actions: [
                if (_topUp!.checkout != null) PrimaryButton(label: 'Ouvrir le paiement', onPressed: _openWindow),
              ],
            ),
          AsyncData(value: Snapshot(:final value)) => _form(value),
          AsyncError(:final error) => ErrorView(
              message: error is AppFailure ? error.message : AppFailure.unknownMessage,
              onRetry: () => ref.invalidate(walletProvider),
            ),
          _ => const LoadingView(),
        },
      );

  Widget _form(Wallet wallet) {
    final operators = widget.isTopUp
        ? ref.watch(chargeOperatorsProvider)
        : ref.watch(paymentOperatorsProvider).value ?? PaymentOperator.fallback;
    final selected = operators.contains(_chosen) ? _chosen! : operators.first;
    final offline = ref.watch(isOfflineProvider);
    return ListView(
      padding: AppSpacing.screenPadding,
      children: [
        AppTextField(
          label: 'Montant (FCFA)',
          controller: _amount,
          errorText: _amountError,
          keyboardType: TextInputType.number,
          inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[\d\s]'))],
          helperText: widget.isTopUp ? null : 'Montant retirable : ${formatFcfa(wallet.withdrawable)}',
          onChanged: (_) => setState(() => _amountError = null),
        ),
        AppSpacing.gap24,
        Text('Opérateur', style: context.textStyles.titleMedium),
        AppSpacing.gap16,
        for (final operator in operators) ...[
          PaymentOptionTile(
            operator: operator,
            selected: selected == operator,
            onTap: () => setState(() => _chosen = operator),
          ),
          AppSpacing.gap8,
        ],
        AppSpacing.gap8,
        InfoNote(
          widget.isTopUp
              ? 'Le montant est crédité dès que votre paiement est confirmé.'
              : 'L’argent part vers votre compte de versement s’il est enregistré, sinon vers le numéro vérifié '
                  'de votre compte Wayicar.',
        ),
        if (offline) ...[AppSpacing.gap16, const InfoNote('Cette opération nécessite une connexion Internet.')],
        if (_failure case final failure?) ...[
          AppSpacing.gap16,
          FailureMessage(failure.message),
          if (failure.code == 'KYC_REQUIRED') ...[
            AppSpacing.gap8,
            SecondaryButton(label: 'Vérifier mon identité', onPressed: () => context.push(AppRoutes.kyc)),
          ],
        ],
        AppSpacing.gap24,
        PrimaryButton(
          label: widget.isTopUp ? 'Recharger' : 'Retirer',
          isLoading: _busy,
          onPressed: offline ? null : () => _submit(wallet, selected),
        ),
      ],
    );
  }
}

class _Result extends StatelessWidget {
  const _Result({required this.title, required this.message, required this.actions, this.loading = false});

  final String title;
  final String message;
  final List<Widget> actions;
  final bool loading;

  @override
  Widget build(BuildContext context) => ListView(
        padding: const EdgeInsets.all(AppSpacing.s24),
        children: [
          if (loading) ...[const Center(child: CircularProgressIndicator()), AppSpacing.gap24],
          CentredHeading(title: title, message: message),
          AppSpacing.gap24,
          ...actions,
        ],
      );
}
