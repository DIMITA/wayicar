import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_ce/hive.dart';

import '../../kyc/domain/kyc_draft.dart';
import '../domain/vehicle.dart';
import '../domain/vehicle_catalog.dart';
import '../domain/vehicle_codes.dart';
import '../domain/vehicle_drafts.dart';

/// Offline copies (catalog, my vehicles) and work in progress (creation
/// wizard, photos and documents not yet sent). Keys carry the user id so a
/// shared phone never mixes two owners.
abstract interface class VehicleLocalStore {
  VehicleCatalog? readCatalog();

  Future<void> writeCatalog(VehicleCatalog catalog);

  List<VehicleSummary>? readList(String userId);

  Future<void> writeList(String userId, List<VehicleSummary> vehicles);

  Vehicle? readVehicle(String userId, String vehicleId);

  Future<void> writeVehicle(String userId, Vehicle vehicle);

  VehicleWizardDraft readWizard(String userId);

  Future<void> writeWizard(String userId, VehicleWizardDraft draft);

  List<PendingPhoto> readPhotoQueue(String userId, String vehicleId);

  Future<void> writePhotoQueue(String userId, String vehicleId, List<PendingPhoto> queue);

  /// Documents being prepared, reusing the KYC draft format (photo per side
  /// + form values).
  Map<VehicleDocumentType, DocumentDraft> readDocumentDrafts(String userId, String vehicleId);

  Future<void> writeDocumentDrafts(String userId, String vehicleId, Map<VehicleDocumentType, DocumentDraft> drafts);
}

class HiveVehicleLocalStore implements VehicleLocalStore {
  HiveVehicleLocalStore(this._box);

  static const boxName = 'vehicles';

  final Box<String> _box;

  @override
  VehicleCatalog? readCatalog() => _readMap('catalog', VehicleCatalog.fromJson);

  @override
  Future<void> writeCatalog(VehicleCatalog catalog) => _write('catalog', catalog.toJson());

  @override
  List<VehicleSummary>? readList(String userId) {
    final json = _decode('list:$userId');
    if (json is! List) return null;
    return json.whereType<Map<String, dynamic>>().map(VehicleSummary.fromJson).toList();
  }

  @override
  Future<void> writeList(String userId, List<VehicleSummary> vehicles) =>
      _write('list:$userId', [for (final vehicle in vehicles) vehicle.toJson()]);

  @override
  Vehicle? readVehicle(String userId, String vehicleId) => _readMap('vehicle:$userId:$vehicleId', Vehicle.fromJson);

  @override
  Future<void> writeVehicle(String userId, Vehicle vehicle) => _write('vehicle:$userId:${vehicle.id}', vehicle.toJson());

  @override
  VehicleWizardDraft readWizard(String userId) =>
      _readMap('wizard:$userId', VehicleWizardDraft.fromJson) ?? VehicleWizardDraft.empty;

  @override
  Future<void> writeWizard(String userId, VehicleWizardDraft draft) => draft.isEmpty
      ? _box.delete('wizard:$userId')
      : _write('wizard:$userId', draft.toJson());

  @override
  List<PendingPhoto> readPhotoQueue(String userId, String vehicleId) {
    final json = _decode('photos:$userId:$vehicleId');
    if (json is! List) return const [];
    return json.whereType<Map<String, dynamic>>().map(PendingPhoto.fromJson).toList();
  }

  @override
  Future<void> writePhotoQueue(String userId, String vehicleId, List<PendingPhoto> queue) =>
      _write('photos:$userId:$vehicleId', [for (final photo in queue) photo.toJson()]);

  @override
  Map<VehicleDocumentType, DocumentDraft> readDocumentDrafts(String userId, String vehicleId) {
    final json = _decode('documents:$userId:$vehicleId');
    if (json is! Map<String, dynamic>) return const {};
    return {
      for (final MapEntry(:key, :value) in json.entries)
        if (VehicleDocumentType.fromApi(key) case final type? when value is Map<String, dynamic>)
          type: DocumentDraft.fromJson(value),
    };
  }

  @override
  Future<void> writeDocumentDrafts(
    String userId,
    String vehicleId,
    Map<VehicleDocumentType, DocumentDraft> drafts,
  ) =>
      _write('documents:$userId:$vehicleId', {
        for (final MapEntry(:key, :value) in drafts.entries)
          if (!value.isEmpty) key.apiName: value.toJson(),
      });

  T? _readMap<T>(String key, T Function(Map<String, dynamic>) parse) {
    final json = _decode(key);
    return json is Map<String, dynamic> ? parse(json) : null;
  }

  Future<void> _write(String key, Object json) => _box.put(key, jsonEncode(json));

  Object? _decode(String key) {
    final raw = _box.get(key);
    if (raw == null) return null;
    try {
      return jsonDecode(raw);
    } on FormatException {
      return null;
    }
  }
}

/// Overridden in `main` once the Hive box is open.
final vehicleLocalStoreProvider = Provider<VehicleLocalStore>(
  (ref) => throw UnimplementedError('vehicleLocalStoreProvider must be overridden'),
);
