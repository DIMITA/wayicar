import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/media/photo_capture.dart';

export '../../../shared/media/photo_capture.dart'
    show CaptureSource, PhotoCapture;

typedef KycPhotoCapture = PhotoCapture;

class ImagePickerKycPhotoCapture extends ImagePickerPhotoCapture {
  ImagePickerKycPhotoCapture({super.picker, super.directory})
    : super(folder: 'kyc_drafts', prefix: 'kyc');
}

final kycPhotoCaptureProvider = Provider<KycPhotoCapture>(
  (ref) => ImagePickerKycPhotoCapture(),
);
