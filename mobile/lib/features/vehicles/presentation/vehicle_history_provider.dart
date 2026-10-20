import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/vehicle_providers.dart';
import '../domain/vehicle_records.dart';

final vehicleHistoryProvider =
    FutureProvider.autoDispose.family<List<VehicleHistoryEntry>, String>((ref, vehicleId) async {
  final ownerId = ref.watch(currentUserIdProvider);
  return switch (await ref.read(vehicleRepositoryProvider).fetchHistory(vehicleId, ownerId: ownerId)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});
