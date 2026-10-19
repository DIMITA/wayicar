import 'package:dio/dio.dart';

import '../../../core/network/result.dart';
import '../../../core/network/retry_interceptor.dart';
import '../domain/kyc_document.dart';
import '../domain/kyc_file.dart';
import '../domain/kyc_repository.dart';

class ApiKycRepository implements KycRepository {
  ApiKycRepository({
    required this._dio,
    Delay? delay,
    this.maxAttempts = 3,
    this.baseDelay = const Duration(seconds: 1),
  }) : _delay = delay ?? Future<void>.delayed;

  final Dio _dio;
  final Delay _delay;

  /// Multipart bodies are not replayed by [RetryInterceptor]: uploads retry
  /// here, rebuilding the body each time.
  final int maxAttempts;
  final Duration baseDelay;

  @override
  Future<Result<KycFile>> fetch() => _fileCall(() => _dio.get('/me/kyc'));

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

  Future<Result<KycDocument>> _upload(
    String path,
    FormData Function() body,
    UploadProgress? onProgress,
  ) async {
    for (var attempt = 0;; attempt++) {
      final result = await guardApi(() async {
        final response = await _dio.post<dynamic>(
          path,
          data: body(),
          onSendProgress: onProgress == null
              ? null
              : (sent, total) {
                  if (total > 0) onProgress(sent / total);
                },
        );
        return KycDocument.fromJson(response.data as Map<String, dynamic>);
      });
      final canRetry = result is Failure<KycDocument> &&
          result.failure.isNetwork &&
          attempt + 1 < maxAttempts;
      if (!canRetry) return result;
      await _delay(baseDelay * (1 << attempt));
    }
  }

  static FormData _form(Map<String, String> fields, Map<String, UploadFile> files) => FormData.fromMap({
        ...fields,
        for (final MapEntry(:key, :value) in files.entries)
          key: MultipartFile.fromBytes(
            value.bytes,
            filename: value.fileName,
            contentType: DioMediaType.parse(value.mediaType),
          ),
      });
}
