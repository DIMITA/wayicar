import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/vehicle_local_store.dart';
import '../data/vehicle_providers.dart';
import '../domain/field_errors.dart';
import '../domain/vehicle.dart';
import '../domain/vehicle_codes.dart';
import '../domain/vehicle_form.dart';
import '../domain/vehicle_repository.dart';
import '../domain/vehicle_sync.dart';
import 'my_vehicles_controller.dart';
import 'vehicle_catalog_controller.dart';

/// One listing, owner view. Shows the offline copy first, then refreshes.
class VehicleController extends AsyncNotifier<Vehicle> {
  VehicleController(this.vehicleId);

  final String vehicleId;

  VehicleRepository get _repository => ref.read(vehicleRepositoryProvider);

  @override
  Future<Vehicle> build() async {
    final userId = ref.watch(currentUserIdProvider);
    final cached = userId == null ? null : ref.read(vehicleLocalStoreProvider).readVehicle(userId, vehicleId);
    if (cached != null) {
      unawaited(Future.microtask(refresh));
      return cached;
    }
    return switch (await _repository.fetch(vehicleId)) {
      Success(:final value) => _remember(value),
      Failure(:final failure) => throw failure,
    };
  }

  Future<AppFailure?> refresh() => _apply(_repository.fetch(vehicleId));

  /// Validates then sends one section. [FieldErrors] when invalid.
  Future<AppFailure?> saveSection(VehicleSection section, VehicleForm form) {
    final errors = validateSection(
      section,
      form,
      catalog: ref.read(catalogOrFallbackProvider),
      currentYear: ref.read(clockProvider)().year,
    );
    if (errors.isNotEmpty) return Future.value(FieldErrors(errors));
    return _apply(pushSection(_repository, vehicleId, section, form));
  }

  Future<AppFailure?> setInstantBooking({required bool enabled}) =>
      _apply(_repository.update(vehicleId, {'instantBooking': enabled}));

  Future<AppFailure?> submit() async {
    final failure = await _apply(_repository.submit(vehicleId));
    // The checklist or the status changed on the server.
    if (failure != null && !failure.isNetwork && ref.mounted) unawaited(refresh());
    return failure;
  }

  Future<AppFailure?> pause() => _apply(_repository.pause(vehicleId));

  Future<AppFailure?> resume() async {
    final failure = await _apply(_repository.resume(vehicleId));
    // Something is missing: the checklist says what.
    if (failure != null && !failure.isNetwork && ref.mounted) unawaited(refresh());
    return failure;
  }

  Future<AppFailure?> archive() => _apply(_repository.archive(vehicleId));

  Future<AppFailure?> restore() => _apply(_repository.restore(vehicleId));

  Future<AppFailure?> delete() async {
    final result = await _repository.delete(vehicleId);
    if (result case Failure(:final failure)) return failure;
    if (ref.mounted && ref.exists(myVehiclesProvider)) ref.read(myVehiclesProvider.notifier).remove(vehicleId);
    return null;
  }

  /// A vehicle returned by another route (wizard, photos…).
  void replace(Vehicle vehicle) => state = AsyncData(_remember(vehicle));

  Future<AppFailure?> _apply(Future<Result<Vehicle>> call) async {
    final result = await call;
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(_remember(value));
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  Vehicle _remember(Vehicle vehicle) {
    final userId = ref.read(currentUserIdProvider);
    if (userId != null) unawaited(ref.read(vehicleLocalStoreProvider).writeVehicle(userId, vehicle));
    if (ref.exists(myVehiclesProvider)) ref.read(myVehiclesProvider.notifier).upsert(vehicle);
    return vehicle;
  }
}

final vehicleProvider =
    AsyncNotifierProvider.family<VehicleController, Vehicle, String>(VehicleController.new);

/// Refreshes the listing if a screen shows it (readiness, photo count…).
void refreshVehicleIfShown(Ref ref, String vehicleId) {
  if (ref.exists(vehicleProvider(vehicleId))) unawaited(ref.read(vehicleProvider(vehicleId).notifier).refresh());
}

/// Zone of the vehicle (`location.timezone`): every date the owner picks is
/// a local date there. Falls back to the offline copy, then UTC.
final vehicleTimezoneProvider = Provider.family<String, String>((ref, vehicleId) {
  final shown = ref.watch(vehicleProvider(vehicleId)).value;
  if (shown != null) return shown.location.timezone;
  final userId = ref.watch(currentUserIdProvider);
  final cached = userId == null ? null : ref.read(vehicleLocalStoreProvider).readVehicle(userId, vehicleId);
  return cached?.location.timezone ?? 'UTC';
});
