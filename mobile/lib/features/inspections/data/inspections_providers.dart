import 'dart:async';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/result.dart';
import '../../../shared/media/image_upload_processor.dart';
import '../../../shared/media/photo_capture.dart';
import '../../vehicles/data/vehicle_location_service.dart';
import '../domain/inspection.dart';
import '../domain/inspections_repository.dart';
import 'api_inspections_repository.dart';

final inspectionsRepositoryProvider = Provider<InspectionsRepository>(
  (ref) => ApiInspectionsRepository(dio: ref.watch(dioProvider)),
);

/// Proofs must stay sharp (the API refuses a shorter side under 720 px) yet
/// cross a 3G link: about 2 MB at 2 048 px.
const inspectionPhotoMaxBytes = 2 * 1024 * 1024;
const inspectionPhotoMaxDimension = 2048;

final inspectionPhotoProcessorProvider = Provider<ImageUploadProcessor>(
  (ref) => const CompressingImageProcessor(
    maxBytes: inspectionPhotoMaxBytes,
    maxDimension: inspectionPhotoMaxDimension,
  ),
);

final inspectionPhotoCaptureProvider = Provider<PhotoCapture>(
  (ref) => ImagePickerPhotoCapture(folder: 'inspection_drafts', prefix: 'inspection'),
);

/// Where the phone is, when it can tell quickly (MFC-08 §6 « lorsque
/// possible »). Never blocks a photo nor a signature.
final capturePositionProvider = Provider<Future<CapturePosition?> Function()>((ref) {
  const service = GeolocatorLocationService();
  return () async {
    try {
      final (latitude, longitude) = await service.currentPosition().timeout(const Duration(seconds: 8));
      return CapturePosition(latitude: latitude, longitude: longitude);
    } on Object {
      return null;
    }
  };
});

/// File of a proof, fetched with the session (the API never serves them in
/// public) and kept while the screen needs it.
final inspectionMediaBytesProvider = FutureProvider.autoDispose.family<Uint8List, String>((ref, url) async {
  final link = ref.keepAlive();
  final timer = Timer(const Duration(minutes: 5), link.close);
  ref.onDispose(timer.cancel);
  return switch (await ref.read(inspectionsRepositoryProvider).mediaBytes(url)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});
