import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/utils/clock.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/payments_local_store.dart';
import '../domain/payment_operator.dart';

/// The Mobile Money operator of the last payment made on this phone. The API
/// keeps no preferred one.
class LastOperatorController extends Notifier<PaymentOperator?> {
  static const cacheKey = 'last-operator';

  @override
  PaymentOperator? build() {
    final userId = ref.watch(currentUserIdProvider);
    if (userId == null) return null;
    final copy = ref.watch(paymentsLocalStoreProvider).read(userId, cacheKey);
    return PaymentOperator.listFromJson([copy?.value]).firstOrNull;
  }

  void remember(PaymentOperator operator) {
    final userId = ref.read(currentUserIdProvider);
    if (userId == null) return;
    unawaited(ref.read(paymentsLocalStoreProvider).write(userId, cacheKey, operator.toJson(), ref.read(clockProvider)()));
    state = operator;
  }
}

final lastOperatorProvider = NotifierProvider<LastOperatorController, PaymentOperator?>(LastOperatorController.new);
