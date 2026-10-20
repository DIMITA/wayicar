import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/vehicle_local_store.dart';
import '../data/vehicle_providers.dart';
import '../domain/vehicle.dart';

/// « Mes véhicules ». Shows the offline copy first, then refreshes.
class MyVehiclesController extends AsyncNotifier<List<VehicleSummary>> {
  @override
  Future<List<VehicleSummary>> build() async {
    final userId = ref.watch(currentUserIdProvider);
    final cached = userId == null ? null : ref.read(vehicleLocalStoreProvider).readList(userId);
    if (cached != null) {
      unawaited(Future.microtask(refresh));
      return cached;
    }
    return switch (await ref.read(vehicleRepositoryProvider).fetchMine()) {
      Success(:final value) => _remember(value),
      Failure(:final failure) => throw failure,
    };
  }

  /// Keeps the current list when the network is down.
  Future<AppFailure?> refresh() async {
    final result = await ref.read(vehicleRepositoryProvider).fetchMine();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(_remember(value));
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  /// After a change on one vehicle: no round trip needed.
  void upsert(Vehicle vehicle) {
    final current = state.value;
    if (current == null) return;
    final summary = vehicle.toSummary();
    final index = current.indexWhere((item) => item.id == vehicle.id);
    final next = [...current];
    if (index < 0) {
      next.insert(0, summary);
    } else {
      next[index] = summary;
    }
    state = AsyncData(_remember(next));
  }

  void remove(String vehicleId) {
    final current = state.value;
    if (current == null) return;
    state = AsyncData(_remember(current.where((item) => item.id != vehicleId).toList()));
  }

  List<VehicleSummary> _remember(List<VehicleSummary> vehicles) {
    final userId = ref.read(currentUserIdProvider);
    if (userId != null) unawaited(ref.read(vehicleLocalStoreProvider).writeList(userId, vehicles));
    return vehicles;
  }
}

final myVehiclesProvider =
    AsyncNotifierProvider<MyVehiclesController, List<VehicleSummary>>(MyVehiclesController.new);
