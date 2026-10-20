import 'dart:typed_data';

import 'package:flutter_riverpod/misc.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/utils/clock.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/vehicles/data/vehicle_local_store.dart';
import 'package:wayicar/features/vehicles/data/vehicle_location_service.dart';
import 'package:wayicar/features/vehicles/data/vehicle_providers.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_drafts.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_repository.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_session.dart';

import '../kyc/kyc_fakes.dart';

export '../kyc/kyc_fakes.dart' show FakeKycImageProcessor, FakeKycPhotoCapture;

class MockVehicleRepository extends Mock implements VehicleRepository {}

const vehicleUserId = 'u1';

/// 20 October 2026, 10:00 UTC, like the KYC tests.
final vehicleNow = DateTime.utc(2026, 10, 20, 10);

const offlineFailure = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

AppFailure apiFailure(String code, String message, {Map<String, dynamic>? details}) =>
    AppFailure(code: code, message: message, statusCode: 409, details: details);

class InMemoryVehicleLocalStore implements VehicleLocalStore {
  VehicleCatalog? catalog;
  final Map<String, List<VehicleSummary>> lists = {};
  final Map<String, Vehicle> vehicles = {};
  final Map<String, VehicleWizardDraft> wizards = {};
  final Map<String, List<PendingPhoto>> photoQueues = {};
  final Map<String, Map<VehicleDocumentType, DocumentDraft>> documentDrafts = {};

  @override
  VehicleCatalog? readCatalog() => catalog;

  @override
  Future<void> writeCatalog(VehicleCatalog value) async => catalog = value;

  @override
  List<VehicleSummary>? readList(String userId) => lists[userId];

  @override
  Future<void> writeList(String userId, List<VehicleSummary> value) async => lists[userId] = value;

  @override
  Vehicle? readVehicle(String userId, String vehicleId) => vehicles['$userId:$vehicleId'];

  @override
  Future<void> writeVehicle(String userId, Vehicle vehicle) async => vehicles['$userId:${vehicle.id}'] = vehicle;

  @override
  VehicleWizardDraft readWizard(String userId) => wizards[userId] ?? VehicleWizardDraft.empty;

  @override
  Future<void> writeWizard(String userId, VehicleWizardDraft draft) async => wizards[userId] = draft;

  @override
  List<PendingPhoto> readPhotoQueue(String userId, String vehicleId) => photoQueues['$userId:$vehicleId'] ?? const [];

  @override
  Future<void> writePhotoQueue(String userId, String vehicleId, List<PendingPhoto> queue) async =>
      photoQueues['$userId:$vehicleId'] = queue;

  @override
  Map<VehicleDocumentType, DocumentDraft> readDocumentDrafts(String userId, String vehicleId) =>
      documentDrafts['$userId:$vehicleId'] ?? const {};

  @override
  Future<void> writeDocumentDrafts(String userId, String vehicleId, Map<VehicleDocumentType, DocumentDraft> drafts) async =>
      documentDrafts['$userId:$vehicleId'] = drafts;
}

class FakeLocationService implements VehicleLocationService {
  (double, double)? position = (6.3654, 2.4183);
  String? error;

  @override
  Future<(double, double)> currentPosition() async {
    if (error != null) throw LocationUnavailable(error!);
    return position!;
  }
}

void registerVehicleFallbacks() {
  registerFallbackValue(UploadFile(bytes: Uint8List(0), fileName: 'x.jpg', mediaType: 'image/jpeg'));
  registerFallbackValue(<String, Object?>{});
  registerFallbackValue(<String, String>{});
  registerFallbackValue(Period(DateTime.utc(2026), DateTime.utc(2026, 2)));
  registerFallbackValue(VehicleDocumentType.registration);
  registerFallbackValue(DateTime.utc(2026));
}

List<Override> vehicleOverrides({
  required VehicleRepository repository,
  InMemoryVehicleLocalStore? store,
  FakeKycPhotoCapture? capture,
  FakeKycImageProcessor? processor,
  FakeLocationService? location,
}) =>
    [
      vehicleRepositoryProvider.overrideWithValue(repository),
      vehicleLocalStoreProvider.overrideWithValue(store ?? InMemoryVehicleLocalStore()),
      vehiclePhotoCaptureProvider.overrideWithValue(capture ?? FakeKycPhotoCapture()),
      vehiclePhotoProcessorProvider.overrideWithValue(processor ?? FakeKycImageProcessor()),
      vehicleDocumentProcessorProvider.overrideWithValue(processor ?? FakeKycImageProcessor()),
      vehicleLocationServiceProvider.overrideWithValue(location ?? FakeLocationService()),
      vehicleUserIdProvider.overrideWithValue(vehicleUserId),
      clockProvider.overrideWithValue(() => vehicleNow),
    ];
