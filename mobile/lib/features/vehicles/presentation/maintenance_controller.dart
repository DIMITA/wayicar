import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../shared/media/photo_capture.dart';
import '../data/vehicle_providers.dart';
import '../domain/availability_forms.dart';
import '../domain/field_errors.dart';
import '../domain/vehicle_codes.dart';
import '../domain/vehicle_records.dart';
import 'vehicle_photos_controller.dart';

/// Result of a declaration or an extension: renters of the impacted
/// bookings are notified by Wayicar.
typedef MaintenanceOutcome = ({AppFailure? failure, int impactedBookings});

/// Maintenance and incidents (MFC-03H).
class MaintenanceController extends AsyncNotifier<List<Maintenance>> {
  MaintenanceController(this.vehicleId);

  final String vehicleId;

  @override
  Future<List<Maintenance>> build() async =>
      switch (await ref.read(vehicleRepositoryProvider).fetchMaintenances(vehicleId)) {
        Success(:final value) => value,
        Failure(:final failure) => throw failure,
      };

  Future<MaintenanceOutcome> declare({
    required MaintenanceType type,
    required DateTime startAt,
    required DateTime? endAt,
    required String description,
  }) async {
    final invalid = validateMaintenance(startAt: startAt, endAt: endAt, description: description);
    if (invalid != null) return (failure: validationFailure(invalid), impactedBookings: 0);
    final body = maintenancePayload(type: type, startAt: startAt, endAt: endAt, description: description);
    return _change(await ref.read(vehicleRepositoryProvider).declareMaintenance(vehicleId, body));
  }

  Future<MaintenanceOutcome> extend(String maintenanceId, DateTime endAt) async =>
      _change(await ref.read(vehicleRepositoryProvider).extendMaintenance(vehicleId, maintenanceId, endAt));

  Future<AppFailure?> resolve(String maintenanceId, String resolution) async {
    final text = resolution.trim();
    if (text.length < 3 || text.length > 1000) {
      return FieldErrors(const {'resolution': 'Décrivez la résolution (3 à 1 000 caractères).'});
    }
    return _reloadAfter(await ref.read(vehicleRepositoryProvider).resolveMaintenance(vehicleId, maintenanceId, text));
  }

  Future<AppFailure?> close(String maintenanceId) async =>
      _reloadAfter(await ref.read(vehicleRepositoryProvider).closeMaintenance(vehicleId, maintenanceId));

  Future<AppFailure?> saveCosts(
    String maintenanceId, {
    required int? cost,
    required String provider,
    required int? mileageKm,
  }) async {
    final name = provider.trim();
    return _reloadAfter(await ref.read(vehicleRepositoryProvider).saveMaintenanceCosts(
          vehicleId,
          maintenanceId,
          cost: cost,
          provider: name.isEmpty ? null : name,
          mileageKm: mileageKm,
        ));
  }

  /// Null when the owner cancels; else whether the invoice was kept.
  Future<({AppFailure? failure})?> addInvoice(String maintenanceId, CaptureSource source) async {
    final capture = ref.read(vehiclePhotoCaptureProvider);
    final repository = ref.read(vehicleRepositoryProvider);
    final processor = ref.read(vehicleDocumentProcessorProvider);
    final String? path;
    try {
      path = await capture.capture(source);
    } on PlatformException {
      return (failure: const AppFailure(code: 'PERMISSION_DENIED', message: VehiclePhotosController.permissionMessage));
    }
    if (path == null) return null;
    final file = await processor.prepare(path);
    final result = file == null
        ? const Failure<void>(AppFailure(code: 'PHOTO_UNREADABLE', message: 'Cette photo est illisible. Reprenez-la.'))
        : await repository.uploadMaintenanceInvoice(vehicleId, maintenanceId, file);
    await capture.delete(path);
    return (failure: ref.mounted ? await _reloadAfter(result) : null);
  }

  Future<MaintenanceOutcome> _change(Result<MaintenanceChange> result) async => switch (result) {
        Success(:final value) => (
            failure: await _reloadAfter(result),
            impactedBookings: value.impactedBookingIds.length,
          ),
        Failure(:final failure) => (failure: failure, impactedBookings: 0),
      };

  Future<AppFailure?> _reloadAfter(Result<Object?> result) async {
    if (result case Failure(:final failure)) return failure;
    ref.invalidateSelf();
    await future;
    return null;
  }
}

final maintenancesProvider = AsyncNotifierProvider.autoDispose
    .family<MaintenanceController, List<Maintenance>, String>(MaintenanceController.new);
