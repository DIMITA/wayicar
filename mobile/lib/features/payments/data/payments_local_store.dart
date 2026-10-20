import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_ce/hive.dart';

import '../../bookings/data/booking_local_store.dart';

/// Offline copies of the payment screens, as the JSON the API sent, with the
/// time they were fetched. Keys carry the user id: a shared phone never
/// mixes two accounts. Only reads are kept: nothing is ever queued here.
abstract interface class PaymentsLocalStore {
  /// The copy under [key]; its value may be null (« none », e.g. no payout
  /// account yet), which differs from no copy at all.
  Cached<Object?>? read(String userId, String key);

  Future<void> write(String userId, String key, Object? value, DateTime savedAt);
}

class HivePaymentsLocalStore implements PaymentsLocalStore {
  HivePaymentsLocalStore(this._box);

  static const boxName = 'payments';

  final Box<String> _box;

  @override
  Cached<Object?>? read(String userId, String key) {
    final raw = _box.get('$userId:$key');
    if (raw == null) return null;
    try {
      final json = jsonDecode(raw);
      if (json is! Map<String, dynamic> || !json.containsKey('value')) return null;
      final savedAt = DateTime.tryParse(json['savedAt']?.toString() ?? '');
      return savedAt == null ? null : Cached(json['value'], savedAt);
    } on FormatException {
      return null;
    }
  }

  @override
  Future<void> write(String userId, String key, Object? value, DateTime savedAt) =>
      _box.put('$userId:$key', jsonEncode({'savedAt': savedAt.toUtc().toIso8601String(), 'value': value}));
}

/// Overridden in `main` once the Hive box is open.
final paymentsLocalStoreProvider = Provider<PaymentsLocalStore>(
  (ref) => throw UnimplementedError('paymentsLocalStoreProvider must be overridden'),
);
