import '../../../core/network/result.dart';
import 'security_event.dart';
import 'user_settings.dart';

abstract interface class SettingsRepository {
  Future<Result<UserSettings>> fetch();
  Future<Result<UserSettings>> update(UserSettings settings);
  Future<Result<UserSettings>> reset();
  Future<Result<void>> changePassword({required String current, required String next});
  Future<Result<void>> deactivate(String password);
  Future<Result<List<SecurityEvent>>> securityEvents();
}
