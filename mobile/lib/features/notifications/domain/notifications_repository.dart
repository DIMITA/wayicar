import 'package:flutter/foundation.dart';

import '../../../core/network/result.dart';
import '../../../shared/models/paged_result.dart';
import 'notification_models.dart';
import 'notification_rules.dart';

/// A page of the centre and the unread count read with it.
@immutable
class InboxPage {
  const InboxPage({required this.page, required this.unreadCount});

  final PagedResult<AppNotification> page;
  final int unreadCount;
}

/// A change of the preferences; absent fields stay as they are.
@immutable
class PreferencesChange {
  const PreferencesChange({this.channels, this.categories, this.quietHours, this.clearQuietHours = false});

  final Map<NotificationChannel, bool>? channels;
  final Map<NotificationCategory, bool>? categories;
  final QuietHours? quietHours;
  final bool clearQuietHours;

  Map<String, dynamic> toJson(int version) => {
    'version': version,
    if (channels case final channels?) 'channels': {for (final e in channels.entries) e.key.apiName: e.value},
    if (categories case final categories?)
      'categories': {for (final e in categories.entries) e.key.apiName: e.value},
    if (clearQuietHours) 'quietHours': null else if (quietHours case final hours?) 'quietHours': hours.toJson(),
  };
}

/// The user routes of MFC-09 (docs/api/MFC-09.md).
abstract interface class NotificationsRepository {
  Future<Result<InboxPage>> inbox(InboxFilter filter, {required int page, required int pageSize});

  Future<Result<int>> unreadCount();

  Future<Result<AppNotification>> markRead(String id);

  Future<Result<AppNotification>> markUnread(String id);

  Future<Result<AppNotification>> archive(String id);

  Future<Result<AppNotification>> unarchive(String id);

  Future<Result<void>> delete(String id);

  /// Returns the unread count left.
  Future<Result<int>> readAll();

  Future<Result<NotificationPreferences>> preferences();

  /// [version]: the one on screen, see [NotificationPreferences.version].
  Future<Result<NotificationPreferences>> updatePreferences(PreferencesChange change, {required int version});

  Future<Result<NotificationPreferences>> resetPreferences();

  /// Returns the id of the registered device.
  Future<Result<String>> registerDevice(String token, String platform);

  Future<Result<void>> removeDevice(String id);
}
