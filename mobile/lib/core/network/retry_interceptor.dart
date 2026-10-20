import 'package:dio/dio.dart';

import 'idempotency.dart' as idempotency;

typedef Delay = Future<void> Function(Duration duration);

/// Retries transient network failures with exponential backoff.
///
/// Only idempotent requests are replayed: GET, HEAD, PUT, DELETE, OPTIONS,
/// and POST when it carries an `Idempotency-Key` header, always with the
/// same key. A keyed request answered `409 IDEMPOTENCY_REQUEST_IN_PROGRESS`
/// (its first attempt still runs on the server) is replayed after
/// [inProgressDelay].
class RetryInterceptor extends Interceptor {
  RetryInterceptor({
    required this._dio,
    this.maxRetries = 3,
    this.baseDelay = const Duration(milliseconds: 500),
    Delay? delay,
  }) : _delay = delay ?? Future<void>.delayed;

  static const idempotencyHeader = idempotency.idempotencyHeader;
  static const inProgressDelay = Duration(seconds: 2);
  static const _attemptKey = 'retry_attempt';
  static const _idempotentMethods = {'GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS'};
  static const _transientErrors = {
    DioExceptionType.connectionTimeout,
    DioExceptionType.sendTimeout,
    DioExceptionType.receiveTimeout,
    DioExceptionType.connectionError,
  };

  final Dio _dio;
  final Delay _delay;
  final int maxRetries;
  final Duration baseDelay;

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    final options = err.requestOptions;
    final attempt = (options.extra[_attemptKey] as int?) ?? 0;
    if (attempt >= maxRetries || !_isRetryable(err)) return handler.next(err);

    await _delay(_inProgress(err) ? inProgressDelay : baseDelay * (1 << attempt));
    options.extra[_attemptKey] = attempt + 1;
    try {
      handler.resolve(await _dio.fetch<dynamic>(options));
    } on DioException catch (retryError) {
      handler.next(retryError);
    }
  }

  bool _inProgress(DioException err) =>
      err.type == DioExceptionType.badResponse &&
      idempotency.isIdempotencyInProgress(err.response) &&
      _hasIdempotencyKey(err.requestOptions.headers);

  bool _isRetryable(DioException err) {
    final options = err.requestOptions;
    if (options.data is FormData) return false;
    if (_inProgress(err)) return true;
    if (!_transientErrors.contains(err.type)) return false;
    final method = options.method.toUpperCase();
    if (_idempotentMethods.contains(method)) return true;
    return method == 'POST' && _hasIdempotencyKey(options.headers);
  }

  bool _hasIdempotencyKey(Map<String, dynamic> headers) => headers.keys
      .any((key) => key.toLowerCase() == idempotencyHeader.toLowerCase());
}
