import '../../../core/network/result.dart';
import 'security_event.dart';
import 'user_settings.dart';
import '../../../shared/data/file_download.dart';

abstract interface class SettingsRepository {
  Future<Result<UserSettings>> fetch();
  Future<Result<UserSettings>> update(UserSettings settings);
  Future<Result<UserSettings>> reset();
  Future<Result<void>> changePassword({required String current, required String next});
  Future<Result<void>> deactivate(String password);

  /// Copy of the personal data (MFC-12M).
  Future<Result<DownloadedFile>> exportData(String password);

  /// Final: the identity is erased, the accounting records stay.
  Future<Result<void>> deleteAccount(String password);
  Future<Result<List<SecurityEvent>>> securityEvents();
}
