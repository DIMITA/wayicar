import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../data/vehicle_local_store.dart';
import '../data/vehicle_providers.dart';
import '../domain/vehicle_catalog.dart';

/// Reference data. Never fails: offline copy, then the API, then the
/// server defaults.
class VehicleCatalogController extends AsyncNotifier<VehicleCatalog> {
  @override
  Future<VehicleCatalog> build() async {
    final cached = ref.read(vehicleLocalStoreProvider).readCatalog();
    if (cached != null) {
      unawaited(Future.microtask(_refresh));
      return cached;
    }
    return await _fetch() ?? VehicleCatalog.fallback;
  }

  Future<void> _refresh() async {
    final fresh = await _fetch();
    if (fresh != null && ref.mounted) state = AsyncData(fresh);
  }

  Future<VehicleCatalog?> _fetch() async {
    final result = await ref.read(vehicleRepositoryProvider).fetchCatalog();
    if (result is! Success<VehicleCatalog>) return null;
    await ref.read(vehicleLocalStoreProvider).writeCatalog(result.value);
    return result.value;
  }
}

final vehicleCatalogProvider =
    AsyncNotifierProvider<VehicleCatalogController, VehicleCatalog>(VehicleCatalogController.new);

/// The catalog for synchronous validation: defaults until loaded.
final catalogOrFallbackProvider = Provider<VehicleCatalog>(
  (ref) => ref.watch(vehicleCatalogProvider).value ?? VehicleCatalog.fallback,
);
