import 'package:flutter/foundation.dart';

import '../../../core/network/result.dart';
import 'kyc_document.dart';
import 'kyc_file.dart';

/// An image ready to be sent: already compressed.
@immutable
class UploadFile {
  const UploadFile({required this.bytes, required this.fileName, required this.mediaType});

  final Uint8List bytes;
  final String fileName;
  final String mediaType;
}

/// Fraction of the request body sent, from 0 to 1.
typedef UploadProgress = void Function(double fraction);

abstract interface class KycRepository {
  Future<Result<KycFile>> fetch();

  /// [back] is required except for a passport (checked by the API).
  Future<Result<KycDocument>> uploadIdentity({
    required Map<String, String> fields,
    required UploadFile front,
    UploadFile? back,
    UploadProgress? onProgress,
  });

  Future<Result<KycDocument>> uploadDrivingLicence({
    required Map<String, String> fields,
    required UploadFile front,
    required UploadFile back,
    UploadProgress? onProgress,
  });

  Future<Result<KycDocument>> uploadSelfie(UploadFile file, {UploadProgress? onProgress});

  Future<Result<KycFile>> submit();

  Future<Result<KycFile>> appeal(String message);
}
