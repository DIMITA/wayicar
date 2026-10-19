import 'package:dio/dio.dart';

import '../../../core/network/result.dart';
import '../domain/security_event.dart';
import '../domain/settings_repository.dart';
import '../domain/user_settings.dart';

class ApiSettingsRepository implements SettingsRepository {
  ApiSettingsRepository(this._dio);

  final Dio _dio;

  @override
  Future<Result<UserSettings>> fetch() => _settingsCall(() => _dio.get('/me/settings'));

  @override
  Future<Result<UserSettings>> update(UserSettings settings) =>
      _settingsCall(() => _dio.patch('/me/settings', data: settings.toJson()));

  @override
  Future<Result<UserSettings>> reset() => _settingsCall(() => _dio.post('/me/settings/reset'));

  @override
  Future<Result<void>> changePassword({required String current, required String next}) =>
      guardApi(() => _dio.post<void>('/me/password', data: {
            'currentPassword': current,
            'newPassword': next,
          }));

  @override
  Future<Result<void>> deactivate(String password) =>
      guardApi(() => _dio.post<void>('/me/deactivate', data: {'password': password}));

  @override
  Future<Result<List<SecurityEvent>>> securityEvents() => guardApi(() async {
        final response = await _dio.get<List<dynamic>>('/me/security-events');
        return (response.data ?? const [])
            .map((e) => SecurityEvent.fromJson(e as Map<String, dynamic>))
            .toList();
      });

  Future<Result<UserSettings>> _settingsCall(Future<Response<dynamic>> Function() call) =>
      guardApi(() async {
        final response = await call();
        return UserSettings.fromJson(response.data as Map<String, dynamic>);
      });
}
