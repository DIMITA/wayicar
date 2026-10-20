import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import 'idempotency.dart';
import 'result.dart';
import 'retry_interceptor.dart';

/// A file ready to be sent: images are already compressed.
@immutable
class UploadFile {
  const UploadFile({
    required this.bytes,
    required this.fileName,
    required this.mediaType,
  });

  final Uint8List bytes;
  final String fileName;
  final String mediaType;
}

/// Fraction of the request body sent, from 0 to 1.
typedef UploadProgress = void Function(double fraction);

/// Multipart bodies are not replayed by [RetryInterceptor]: uploads retry
/// here on network failures, rebuilding the body each time and sending the
/// same `Idempotency-Key`, and wait while the server still runs the first
/// attempt (`409 IDEMPOTENCY_REQUEST_IN_PROGRESS`).
class MultipartUploader {
  MultipartUploader({
    required this._dio,
    Delay? delay,
    this.maxAttempts = 3,
    this.baseDelay = const Duration(seconds: 1),
  }) : _delay = delay ?? Future<void>.delayed;

  static const inProgressDelay = Duration(seconds: 2);

  final Dio _dio;
  final Delay _delay;
  final int maxAttempts;
  final Duration baseDelay;

  Future<Result<T>> post<T>(
    String path,
    FormData Function() body,
    T Function(dynamic data) parse, {
    UploadProgress? onProgress,
    String? idempotencyKey,
  }) async {
    for (var attempt = 0; ; attempt++) {
      final result = await guardApi(() async {
        final response = await _dio.post<dynamic>(
          path,
          data: body(),
          options: idempotencyKey == null ? null : Options(headers: idempotencyHeaders(idempotencyKey)),
          onSendProgress: onProgress == null
              ? null
              : (sent, total) {
                  if (total > 0) onProgress(sent / total);
                },
        );
        return parse(response.data);
      });
      if (result is! Failure<T> || attempt + 1 >= maxAttempts) return result;
      final inProgress = idempotencyKey != null && result.failure.code == idempotencyInProgressCode;
      if (!inProgress && !result.failure.isNetwork) return result;
      await _delay(inProgress ? inProgressDelay : baseDelay * (1 << attempt));
    }
  }

  static FormData form(
    Map<String, String> fields,
    Map<String, UploadFile> files,
  ) => FormData.fromMap({
    ...fields,
    for (final MapEntry(:key, :value) in files.entries)
      key: MultipartFile.fromBytes(
        value.bytes,
        filename: value.fileName,
        contentType: DioMediaType.parse(value.mediaType),
      ),
  });
}
