import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/media/image_upload_processor.dart';
import '../../../shared/media/photo_capture.dart';
import '../../inspections/data/inspections_providers.dart';
import '../domain/disputes_repository.dart';
import 'api_disputes_repository.dart';

final disputesRepositoryProvider = Provider<DisputesRepository>(
  (ref) => ApiDisputesRepository(dio: ref.watch(dioProvider)),
);

/// Evidence must stay readable yet cross a 3G link, like the inspection photos.
final disputeEvidenceProcessorProvider = Provider<ImageUploadProcessor>(
  (ref) =>
      const CompressingImageProcessor(maxBytes: inspectionPhotoMaxBytes, maxDimension: inspectionPhotoMaxDimension),
);

final disputeEvidenceCaptureProvider = Provider<PhotoCapture>(
  (ref) => ImagePickerPhotoCapture(folder: 'dispute_drafts', prefix: 'dispute'),
);
