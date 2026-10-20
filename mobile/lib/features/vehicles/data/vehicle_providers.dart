import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/media/image_upload_processor.dart';
import '../../../shared/media/photo_capture.dart';
import '../domain/vehicle_repository.dart';
import 'api_vehicle_repository.dart';

final vehicleRepositoryProvider = Provider<VehicleRepository>(
  (ref) => ApiVehicleRepository(dio: ref.watch(dioProvider)),
);

/// Listing photos: sharp enough for a full-screen gallery, light on 3G.
const vehiclePhotoMaxBytes = 1024 * 1024;
const vehiclePhotoMaxDimension = 1600;

/// Documents keep the KYC quality: an operator must read them.
const vehicleDocumentMaxBytes = 1536 * 1024;
const vehicleDocumentMaxDimension = 2000;

final vehiclePhotoProcessorProvider = Provider<ImageUploadProcessor>(
  (ref) => const CompressingImageProcessor(maxBytes: vehiclePhotoMaxBytes, maxDimension: vehiclePhotoMaxDimension),
);

final vehicleDocumentProcessorProvider = Provider<ImageUploadProcessor>(
  (ref) => const CompressingImageProcessor(
    maxBytes: vehicleDocumentMaxBytes,
    maxDimension: vehicleDocumentMaxDimension,
  ),
);

final vehiclePhotoCaptureProvider = Provider<PhotoCapture>(
  (ref) => ImagePickerPhotoCapture(folder: 'vehicle_drafts', prefix: 'vehicle'),
);
