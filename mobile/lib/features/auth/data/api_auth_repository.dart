import 'package:dio/dio.dart';

import '../../../core/network/result.dart';
import '../../../core/network/token_refresher.dart';
import '../../../core/storage/token_storage.dart';
import '../../../shared/data/user_cache.dart';
import '../../../shared/models/app_user.dart';
import '../domain/auth_repository.dart';
import '../domain/registration_request.dart';

class ApiAuthRepository implements AuthRepository {
  ApiAuthRepository({
    required this._dio,
    required this._tokens,
    required this._userCache,
  });

  final Dio _dio;
  final TokenStorage _tokens;
  final UserCache _userCache;

  /// Used by the auth interceptor with a Dio that has no auth interceptor.
  static Future<AuthTokens?> refreshWith(Dio dio, String refreshToken) =>
      refreshTokensWith(dio, refreshToken);

  @override
  Future<Result<Duration>> startRegistration(String phone) => guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(
          '/auth/registration/start',
          data: {'phone': phone},
        );
        final seconds = (response.data?['expiresInSeconds'] as num?)?.toInt() ?? 0;
        return Duration(seconds: seconds);
      });

  @override
  Future<Result<String>> verifyRegistration({required String phone, required String code}) =>
      guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(
          '/auth/registration/verify',
          data: {'phone': phone, 'code': code},
        );
        return response.data!['registrationToken'] as String;
      });

  @override
  Future<Result<AppUser>> completeRegistration(RegistrationRequest request) =>
      _authenticate('/auth/registration/complete', request.toJson());

  @override
  Future<Result<AppUser>> login({required String identifier, required String password, String? mfaCode}) =>
      _authenticate('/auth/login', {'identifier': identifier, 'password': password, 'mfaCode': ?mfaCode});

  @override
  Future<Result<void>> requestLoginOtp(String phone) =>
      guardApi(() => _dio.post<void>('/auth/login/otp/request', data: {'phone': phone}));

  @override
  Future<Result<AppUser>> verifyLoginOtp({required String phone, required String code}) =>
      _authenticate('/auth/login/otp/verify', {'phone': phone, 'code': code});

  @override
  Future<Result<String>> forgotPassword(String identifier) => guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(
          '/auth/password/forgot',
          data: {'identifier': identifier},
        );
        return response.data!['message'] as String;
      });

  @override
  Future<Result<void>> resetPassword({
    required String identifier,
    required String code,
    required String newPassword,
  }) =>
      guardApi(() => _dio.post<void>('/auth/password/reset', data: {
            'identifier': identifier,
            'code': code,
            'newPassword': newPassword,
          }));

  @override
  Future<void> logout() async {
    try {
      await _dio.post<void>('/auth/logout');
    } on DioException {
      // The server session expires on its own; the device must sign out now.
    }
    await _clearLocalSession();
  }

  @override
  Future<Result<void>> logoutAll() async {
    final result = await guardApi(() => _dio.post<void>('/auth/logout-all'));
    if (result is Success) await _clearLocalSession();
    return result;
  }

  Future<Result<AppUser>> _authenticate(String path, Map<String, dynamic> body) =>
      guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(path, data: body);
        final data = response.data!;
        final user = AppUser.fromJson(data['user'] as Map<String, dynamic>);
        await _tokens.saveTokens(AuthTokens.fromJson(data));
        await _userCache.write(user);
        return user;
      });

  Future<void> _clearLocalSession() async {
    await _tokens.clear();
    await _userCache.clear();
  }
}
