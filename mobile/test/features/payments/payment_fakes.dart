import 'package:flutter_riverpod/misc.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/utils/clock.dart';
import 'package:wayicar/features/payments/data/payments_local_store.dart';
import 'package:wayicar/features/payments/data/payments_providers.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/domain/payments_repository.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/shared/data/cached.dart';
import 'package:wayicar/shared/data/offline_copy_store.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../bookings/booking_fakes.dart';

class MockPaymentsRepository extends Mock implements PaymentsRepository {}

/// 20 October 2026, 10:00 UTC.
final paymentsNow = DateTime.utc(2026, 10, 20, 10);

class InMemoryOfflineCopyStore implements OfflineCopyStore {
  final Map<String, Cached<Object?>> copies = {};

  @override
  Cached<Object?>? read(String userId, String key) => copies['$userId:$key'];

  @override
  Future<void> write(String userId, String key, Object? value, DateTime savedAt) async =>
      copies['$userId:$key'] = Cached(value, savedAt);
}

void registerPaymentFallbacks() {
  registerFallbackValue(const TransactionQuery());
  registerFallbackValue(const PayoutAccountInput(operator: 'MTN', phone: '+2290197000002', holderName: 'K', code: '000000'));
}

/// A verified owner `u1`.
AppUser verifiedOwner() => verifiedUser(roles: const ['DRIVER', 'OWNER']);

List<Override> paymentOverrides({
  required PaymentsRepository repository,
  required OfflineCopyStore store,
  AppUser? user,
  bool? online,
}) =>
    [
      if (online != null) connectivityProvider.overrideWith((ref) => Stream.value(online)),
      paymentsRepositoryProvider.overrideWithValue(repository),
      paymentsLocalStoreProvider.overrideWithValue(store),
      profileRepositoryProvider.overrideWithValue(profileOf(user ?? verifiedOwner())),
      clockProvider.overrideWithValue(() => paymentsNow),
    ];
