import 'package:dio/dio.dart';
import '../storage/secure_storage.dart';
import 'api_endpoints.dart';

class DioClient {
  final Dio _dio;
  final SecureStorage _storage;
  bool _isRefreshing = false;

  DioClient(this._storage)
      : _dio = Dio(
          BaseOptions(
            baseUrl: ApiEndpoints.baseUrl,
            connectTimeout: const Duration(seconds: 10),
            receiveTimeout: const Duration(seconds: 20),
            headers: {'Content-Type': 'application/json'},
          ),
        ) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: _onRequest,
        onError: _onError,
      ),
    );
  }

  Dio get raw => _dio;

  Future<void> _onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    final access = await _storage.readAccessToken();
    if (access != null) {
      options.headers['Authorization'] = 'Bearer $access';
    }
    handler.next(options);
  }

  Future<void> _onError(DioException err, ErrorInterceptorHandler handler) async {
    final response = err.response;
    if (response?.statusCode == 401 && !_isRefreshing) {
      _isRefreshing = true;
      try {
        final refresh = await _storage.readRefreshToken();
        if (refresh == null) throw err;
        final res = await Dio(BaseOptions(baseUrl: ApiEndpoints.baseUrl))
            .post(ApiEndpoints.refresh, data: {'refreshToken': refresh});
        await _storage.saveTokens(
          access: res.data['accessToken'] as String,
          refresh: res.data['refreshToken'] as String,
        );
        // Retry original request with new token
        final req = err.requestOptions;
        req.headers['Authorization'] = 'Bearer ${res.data['accessToken']}';
        final retry = await _dio.fetch(req);
        return handler.resolve(retry);
      } catch (_) {
        await _storage.clear();
        // surface to caller; routing layer will redirect to /auth/phone
      } finally {
        _isRefreshing = false;
      }
    }
    handler.next(err);
  }
}
