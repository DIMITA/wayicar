import 'package:dio/dio.dart';

import '../../../core/network/idempotency.dart';
import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import '../../../core/network/retry_interceptor.dart';
import '../domain/kyc_document.dart';
import '../domain/kyc_file.dart';
import '../domain/kyc_repository.dart';
import '../domain/kyc_requirements.dart';

class ApiKycRepository implements KycRepository {
  ApiKycRepository({required this._dio, Delay? delay}) : _uploader = MultipartUploader(dio: _dio, delay: delay);

  final Dio _dio;
  final MultipartUploader _uploader;

  @override
  Future<Result<KycFile>> fetch() => _fileCall(() => _dio.get('/me/kyc'));

  @override
  Future<Result<KycRequirements>> requirements() => guardApi(
        () async => KycRequirements.fromJson((await _dio.get('/kyc/requirements')).data as Map<String, dynamic>),
      );

  @override
  Future<Result<KycDocument>> uploadIdentity({
    required Map<String, String> fields,
    required UploadFile front,
    UploadFile? back,
    UploadProgress? onProgress,
  }) =>
      _upload(
        '/me/kyc/documents/identity',
        () => _form(fields, {'front': front, 'back': ?back}),
        onProgress,
      );

  @override
  Future<Result<KycDocument>> uploadDrivingLicence({
    required Map<String, String> fields,
    required UploadFile front,
    required UploadFile back,
    UploadProgress? onProgress,
  }) =>
      _upload(
        '/me/kyc/documents/driving-licence',
        () => _form(fields, {'front': front, 'back': back}),
        onProgress,
      );

  @override
  Future<Result<KycDocument>> uploadSelfie(UploadFile file, {UploadProgress? onProgress}) =>
      _upload('/me/kyc/documents/selfie', () => _form(const {}, {'file': file}), onProgress);

  @override
  Future<Result<KycFile>> submit() => _fileCall(() => _dio.post('/me/kyc/submit'));

  @override
  Future<Result<KycFile>> appeal(String message) =>
      _fileCall(() => _dio.post('/me/kyc/appeal', data: {'message': message}));

  Future<Result<KycFile>> _fileCall(Future<Response<dynamic>> Function() call) => guardApi(
        () async => KycFile.fromJson((await call()).data as Map<String, dynamic>),
      );

  Future<Result<KycDocument>> _upload(String path, FormData Function() body, UploadProgress? onProgress) =>
      _uploader.post(
        path,
        body,
        (data) => KycDocument.fromJson(data as Map<String, dynamic>),
        onProgress: onProgress,
        idempotencyKey: newIdempotencyKey(),
      );

  static FormData _form(Map<String, String> fields, Map<String, UploadFile> files) =>
      MultipartUploader.form(fields, files);
}
