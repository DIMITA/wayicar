import 'dart:typed_data';

import 'package:flutter_riverpod/misc.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/multipart_uploader.dart';
import 'package:wayicar/features/inspections/data/inspection_local_store.dart';
import 'package:wayicar/features/inspections/data/inspections_providers.dart';
import 'package:wayicar/features/inspections/domain/inspection.dart';
import 'package:wayicar/features/inspections/domain/inspections_repository.dart';
import 'package:wayicar/shared/media/image_upload_processor.dart';
import 'package:wayicar/shared/media/photo_capture.dart';

class MockInspectionsRepository extends Mock implements InspectionsRepository {}

class InMemoryInspectionLocalStore implements InspectionLocalStore {
  final Map<String, List<PendingInspectionPhoto>> queues = {};

  @override
  List<PendingInspectionPhoto> readQueue(String userId, String bookingId, InspectionPhase phase) =>
      queues['$userId:$bookingId:${phase.path}'] ?? const [];

  @override
  Future<void> writeQueue(String userId, String bookingId, InspectionPhase phase, List<PendingInspectionPhoto> queue) async =>
      queues['$userId:$bookingId:${phase.path}'] = queue;
}

/// Returns [path] for each capture, or null to mimic a cancelled camera.
class FakePhotoCapture implements PhotoCapture {
  String? path = '/drafts/photo.jpg';
  final List<String> deleted = [];

  @override
  Future<String?> capture(CaptureSource source, {bool selfie = false}) async => path;

  @override
  Future<List<String>> captureMany({required int limit}) async => [?path];

  @override
  Future<void> delete(String path) async => deleted.add(path);
}

class FakeImageProcessor implements ImageUploadProcessor {
  bool readable = true;

  @override
  Future<UploadFile?> prepare(String path) async => readable
      ? UploadFile(bytes: Uint8List.fromList([0xff, 0xd8]), fileName: 'photo.jpg', mediaType: 'image/jpeg')
      : null;
}

void registerInspectionFallbacks() {
  registerFallbackValue(InspectionPhase.checkIn);
  registerFallbackValue(const ReadingsUpdate());
  registerFallbackValue(PendingInspectionPhoto(
    path: '',
    zone: InspectionZone.front,
    capturedAt: DateTime.utc(2026),
    idempotencyKey: '',
  ));
  registerFallbackValue(UploadFile(bytes: Uint8List(0), fileName: '', mediaType: ''));
  registerFallbackValue(const DamageDraft(
    type: DamageType.other,
    severity: DamageSeverity.minor,
    zone: InspectionZone.other,
    description: '',
    mediaIds: [],
  ));
}

List<Override> inspectionOverrides({
  required InspectionsRepository repository,
  required InspectionLocalStore store,
  required FakePhotoCapture capture,
  FakeImageProcessor? processor,
}) =>
    [
      inspectionsRepositoryProvider.overrideWithValue(repository),
      inspectionLocalStoreProvider.overrideWithValue(store),
      inspectionPhotoCaptureProvider.overrideWithValue(capture),
      inspectionPhotoProcessorProvider.overrideWithValue(processor ?? FakeImageProcessor()),
      capturePositionProvider.overrideWithValue(() async => null),
    ];
