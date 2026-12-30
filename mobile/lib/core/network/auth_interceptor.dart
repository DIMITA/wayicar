import 'package:dio/dio.dart';

import '../storage/token_storage.dart';

/// Returns rotated tokens, or null when the refresh token is rejected.
/// Throws [DioException] on transport failure.
typedef RefreshTokens = Future<AuthTokens?> Function(String refreshToken);

/// Attaches the bearer token. On 401, refreshes once (single-flight) and
/// replays the request; logs out when the refresh token is rejected.
class AuthInterceptor extends Interceptor {
  AuthInterceptor({
    required this._dio,
    required this._storage,
    required this._refresh,
    required this._onSessionExpired,
  });

  /// `extra` of a request sent without the session (see [onRequest]).
  static const anonymous = {'auth_anonymous': true};

  static const _authHeader = 'Authorization';
  static const _replayedKey = 'auth_replayed';

  final Dio _dio;
  final TokenStorage _storage;
  final RefreshTokens _refresh;
  final void Function() _onSessionExpired;
  Future<String?>? _inflightRefresh;

  @override
  Future<void> onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    if (options.extra[anonymous.keys.single] == true) return handler.next(options);
    final token = await _storage.readAccessToken();
    if (token != null) options.headers[_authHeader] = 'Bearer $token';
    handler.next(options);
  }

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    final request = err.requestOptions;
    final sentHeader = request.headers[_authHeader];
    final canRefresh = err.response?.statusCode == 401 &&
        sentHeader is String &&
        request.extra[_replayedKey] != true;
    if (!canRefresh) return handler.next(err);

    final newToken = await _refreshOnce(sentHeader.substring('Bearer '.length));
    if (newToken == null) return handler.next(err);

    request.extra[_replayedKey] = true;
    try {
      handler.resolve(await _dio.fetch<dynamic>(request));
    } on DioException catch (replayError) {
      handler.next(replayError);
    }
  }

  Future<String?> _refreshOnce(String rejectedToken) =>
      _inflightRefresh ??= _refreshTokens(rejectedToken).whenComplete(() {
        _inflightRefresh = null;
      });

  Future<String?> _refreshTokens(String rejectedToken) async {
    final current = await _storage.readAccessToken();
    if (current != null && current != rejectedToken) return current;

    final refreshToken = await _storage.readRefreshToken();
    if (refreshToken == null) return _expireSession();
    try {
      final tokens = await _refresh(refreshToken);
      if (tokens == null) return _expireSession();
      await _storage.saveTokens(tokens);
      return tokens.accessToken;
    } on DioException {
      return null;
    }
  }

  Future<String?> _expireSession() async {
    await _storage.clear();
    _onSessionExpired();
    return null;
  }
}
