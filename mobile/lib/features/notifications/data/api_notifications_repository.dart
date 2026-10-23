import 'package:dio/dio.dart';

import '../../../core/network/result.dart';
import '../../../shared/models/paged_result.dart';
import '../domain/notification_models.dart';
import '../domain/notification_rules.dart';
import '../domain/notifications_repository.dart';

class ApiNotificationsRepository implements NotificationsRepository {
  ApiNotificationsRepository({required this._dio});

  final Dio _dio;

  static Map<String, dynamic> _map(Object? data) => data as Map<String, dynamic>;

  static int _unread(Map<String, dynamic> json) => (json['unreadCount'] as num?)?.toInt() ?? 0;

  Future<Result<AppNotification>> _act(String id, String action) => guardApi(
    () async => AppNotification.fromJson(_map((await _dio.post('/notifications/$id/$action')).data)),
  );

  Future<Result<NotificationPreferences>> _preferences(Future<Response<dynamic>> Function() call) =>
      guardApi(() async => NotificationPreferences.fromJson(_map((await call()).data)));

  @override
  Future<Result<InboxPage>> inbox(InboxFilter filter, {required int page, required int pageSize}) => guardApi(() async {
    final json = _map(
      (await _dio.get('/notifications', queryParameters: {...filter.query, 'page': page, 'pageSize': pageSize})).data,
    );
    return InboxPage(page: PagedResult.fromJson(json, AppNotification.fromJson), unreadCount: _unread(json));
  });

  @override
  Future<Result<int>> unreadCount() =>
      guardApi(() async => _unread(_map((await _dio.get('/notifications/unread-count')).data)));

  @override
  Future<Result<AppNotification>> markRead(String id) => _act(id, 'read');

  @override
  Future<Result<AppNotification>> markUnread(String id) => _act(id, 'unread');

  @override
  Future<Result<AppNotification>> archive(String id) => _act(id, 'archive');

  @override
  Future<Result<AppNotification>> unarchive(String id) => _act(id, 'unarchive');

  @override
  Future<Result<void>> delete(String id) => guardApi(() async {
    await _dio.delete<dynamic>('/notifications/$id');
  });

  @override
  Future<Result<int>> readAll() =>
      guardApi(() async => _unread(_map((await _dio.post('/notifications/read-all', data: const {})).data)));

  @override
  Future<Result<NotificationPreferences>> preferences() =>
      _preferences(() => _dio.get('/me/notification-preferences'));

  @override
  Future<Result<NotificationPreferences>> updatePreferences(PreferencesChange change, {required int version}) =>
      _preferences(() => _dio.patch('/me/notification-preferences', data: change.toJson(version)));

  @override
  Future<Result<NotificationPreferences>> resetPreferences() =>
      _preferences(() => _dio.post('/me/notification-preferences/reset'));

  @override
  Future<Result<String>> registerDevice(String token, String platform) => guardApi(() async {
    final json = _map((await _dio.post('/me/push-devices', data: {'token': token, 'platform': platform})).data);
    return json['id'].toString();
  });

  @override
  Future<Result<void>> removeDevice(String id) => guardApi(() async {
    await _dio.delete<dynamic>('/me/push-devices/$id');
  });
}
