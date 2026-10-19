import 'package:dio/dio.dart';

typedef Delay = Future<void> Function(Duration duration);

/// Retries transient network failures with exponential backoff.
///
/// Only idempotent requests are replayed: GET, HEAD, PUT, DELETE, OPTIONS,
/// and POST when it carries an `Idempotency-Key` header.
class RetryInterceptor extends Interceptor {
  RetryInterceptor({
    required this._dio,
    this.maxRetries = 3,
    this.baseDelay = const Duration(milliseconds: 500),
    Delay? delay,
  }) : _delay = delay ?? Future<void>.delayed;

  static const idempotencyHeader = 'Idempotency-Key';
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

    await _delay(baseDelay * (1 << attempt));
    options.extra[_attemptKey] = attempt + 1;
    try {
      handler.resolve(await _dio.fetch<dynamic>(options));
    } on DioException catch (retryError) {
      handler.next(retryError);
    }
  }

  bool _isRetryable(DioException err) {
    if (!_transientErrors.contains(err.type)) return false;
    final options = err.requestOptions;
    if (options.data is FormData) return false;
    final method = options.method.toUpperCase();
    if (_idempotentMethods.contains(method)) return true;
    return method == 'POST' && _hasIdempotencyKey(options.headers);
  }

  bool _hasIdempotencyKey(Map<String, dynamic> headers) => headers.keys
      .any((key) => key.toLowerCase() == idempotencyHeader.toLowerCase());
}
