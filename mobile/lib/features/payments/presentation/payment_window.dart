import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kkiapay_flutter_sdk/kkiapay_flutter_sdk.dart';

import '../../../core/network/result.dart';
import '../../../core/theme/app_theme.dart';
import '../data/payments_providers.dart';
import '../domain/payment_checkout.dart';

/// Null when there is no window to open; an error too, so the screen keeps
/// waiting for the API.
final paymentCheckoutProvider = FutureProvider.autoDispose.family<PaymentCheckout?, String>(
  (ref, paymentId) async => switch (await ref.watch(paymentsRepositoryProvider).checkout(paymentId)) {
    Success(:final value) => value,
    Failure() => null,
  },
);

/// Opens the window of the provider. Gives its transaction id, or null when
/// the renter closes it before paying.
typedef PaymentWindow = Future<String?> Function(BuildContext context, PaymentCheckout checkout, {String? phone});

final paymentWindowProvider = Provider<PaymentWindow>((ref) => _openKkiapay);

/// KKiaPay handles the operators, the number and the secret code.
Future<String?> _openKkiapay(BuildContext context, PaymentCheckout checkout, {String? phone}) {
  final theme = '#${(context.colors.primary.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';
  return Navigator.of(context, rootNavigator: true).push<String>(
    MaterialPageRoute(
      fullscreenDialog: true,
      builder: (_) => _KkiapayPage(checkout: checkout, phone: phone, theme: theme),
    ),
  );
}

class _KkiapayPage extends StatefulWidget {
  const _KkiapayPage({required this.checkout, required this.phone, required this.theme});

  final PaymentCheckout checkout;
  final String? phone;
  final String theme;

  @override
  State<_KkiapayPage> createState() => _KkiapayPageState();
}

class _KkiapayPageState extends State<_KkiapayPage> {
  bool _closed = false;

  void _onEvent(Map<String, dynamic> event, BuildContext _) {
    final status = event['status'];
    // PAYMENT_INIT only says that the window is ready.
    if (_closed || !mounted || (status != 'PAYMENT_SUCCESS' && status != 'PAYMENT_CANCELLED')) return;
    _closed = true;
    Navigator.of(context).pop(status == 'PAYMENT_SUCCESS' ? event['transactionId']?.toString() : null);
  }

  @override
  Widget build(BuildContext context) => KKiaPay(
        amount: widget.checkout.amount,
        apikey: widget.checkout.publicKey,
        sandbox: widget.checkout.sandbox,
        partnerId: widget.checkout.chargeId,
        data: widget.checkout.chargeId,
        reason: widget.checkout.reason,
        phone: widget.phone?.replaceAll('+', '') ?? '',
        paymentMethods: [widget.checkout.byCard ? 'card' : 'momo'],
        theme: widget.theme,
        callback: _onEvent,
      );
}
