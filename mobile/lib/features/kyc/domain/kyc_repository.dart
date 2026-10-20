import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import 'kyc_document.dart';
import 'kyc_file.dart';
import 'kyc_requirements.dart';

export '../../../core/network/multipart_uploader.dart' show UploadFile, UploadProgress;

abstract interface class KycRepository {
  Future<Result<KycFile>> fetch();

  /// `GET /kyc/requirements`.
  Future<Result<KycRequirements>> requirements();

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
