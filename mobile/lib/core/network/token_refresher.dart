import 'package:dio/dio.dart';

import '../storage/token_storage.dart';

/// POST /auth/refresh with a Dio that has no auth interceptor.
/// Returns null when the refresh token is rejected (4xx).
Future<AuthTokens?> refreshTokensWith(Dio dio, String refreshToken) async {
  try {
    final response = await dio.post<Map<String, dynamic>>(
      '/auth/refresh',
      data: {'refreshToken': refreshToken},
    );
    return AuthTokens.fromJson(response.data!);
  } on DioException catch (error) {
    final status = error.response?.statusCode;
    if (status != null && status >= 400 && status < 500) return null;
    rethrow;
  }
}
