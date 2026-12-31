import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/public_config.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../data/payments_local_store.dart';
import '../data/payments_providers.dart';
import '../domain/payment_operator.dart';

/// The Mobile Money operators to offer. Never fails: the last list loaded,
/// or MTN and Moov when none was ever loaded, stands in while the API is
/// out of reach. The API stays the judge (`422 PAYMENT_OPERATOR_UNSUPPORTED`).
class PaymentOperatorsController extends AsyncNotifier<List<PaymentOperator>> {
  /// The list is the same for every account.
  static const copyOwner = 'public';
  static const cacheKey = 'operators';

  @override
  Future<List<PaymentOperator>> build() async {
    final copy = _readCopy();
    if (copy != null) {
      unawaited(Future.microtask(_refresh));
      return copy;
    }
    return await _fetch() ?? PaymentOperator.fallback;
  }

  Future<void> _refresh() async {
    final fresh = await _fetch();
    if (fresh != null && ref.mounted) state = AsyncData(fresh);
  }

  /// Null when unreachable or empty.
  Future<List<PaymentOperator>?> _fetch() async {
    final result = await ref.read(paymentsRepositoryProvider).operators();
    if (result case Success(:final value) when value.isNotEmpty) {
      unawaited(ref.read(paymentsLocalStoreProvider).write(
        copyOwner,
        cacheKey,
        [for (final operator in value) operator.toJson()],
        ref.read(clockProvider)(),
      ));
      return value;
    }
    return null;
  }

  List<PaymentOperator>? _readCopy() {
    final operators = PaymentOperator.listFromJson(ref.read(paymentsLocalStoreProvider).read(copyOwner, cacheKey)?.value);
    return operators.isEmpty ? null : operators;
  }
}

final paymentOperatorsProvider = AsyncNotifierProvider<PaymentOperatorsController, List<PaymentOperator>>(
  PaymentOperatorsController.new,
);

/// What pays a booking or a top-up: the operators, and the card once the
/// administration has opened it.
final chargeOperatorsProvider = Provider<List<PaymentOperator>>((ref) => [
      ...ref.watch(paymentOperatorsProvider).value ?? PaymentOperator.fallback,
      if (ref.watch(publicConfigProvider).isOpen('cardPayments', byDefault: false)) PaymentOperator.card,
    ]);

/// What receives a payout: the operators, and a bank account.
final payoutOperatorsProvider = Provider<List<PaymentOperator>>((ref) => [
      ...ref.watch(paymentOperatorsProvider).value ?? PaymentOperator.fallback,
      if (ref.watch(publicConfigProvider).isOpen('bankPayouts', byDefault: false)) PaymentOperator.bank,
    ]);
