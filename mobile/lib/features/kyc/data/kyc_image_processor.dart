import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/media/image_upload_processor.dart' as media;

export '../../../shared/media/image_upload_processor.dart'
    show ImageUploadProcessor;

/// Target size of a KYC photo: quick on 3G and far below the 8 MB limit of
/// the API (`kyc.documentMaxBytes`).
const kycUploadMaxBytes = 1536 * 1024;

/// Enough for an operator to read a document, with margin for zooming.
const kycUploadMaxDimension = 2000;

typedef KycImageProcessor = media.ImageUploadProcessor;

Uint8List? compressForUpload(
  Uint8List bytes, {
  int maxBytes = kycUploadMaxBytes,
  int maxDimension = kycUploadMaxDimension,
}) => media.compressForUpload(
  bytes,
  maxBytes: maxBytes,
  maxDimension: maxDimension,
);

class CompressingImageProcessor extends media.CompressingImageProcessor {
  const CompressingImageProcessor()
    : super(maxBytes: kycUploadMaxBytes, maxDimension: kycUploadMaxDimension);
}

final kycImageProcessorProvider = Provider<KycImageProcessor>(
  (ref) => const CompressingImageProcessor(),
);
