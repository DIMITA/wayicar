import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/notifications/domain/notification_models.dart';
import 'package:wayicar/features/notifications/domain/notification_rules.dart';
import 'package:wayicar/features/notifications/domain/notifications_repository.dart';
import 'package:wayicar/shared/models/paged_result.dart';

/// In-memory centre and preferences, as the API would answer. Every
/// signed-in screen gets one (empty) through `baseOverrides`.
class FakeNotificationsRepository implements NotificationsRepository {
  FakeNotificationsRepository({List<Map<String, dynamic>> items = const [], Map<String, dynamic>? preferences})
    : items = [...items],
      preferencesJson = preferences;

  final List<Map<String, dynamic>> items;
  Map<String, dynamic>? preferencesJson;

  /// The next call fails with this, then the fake answers again.
  AppFailure? nextFailure;
  final List<String> calls = [];
  final List<Map<String, dynamic>> preferenceChanges = [];

  Result<T> _answer<T>(String call, T Function() value) {
    calls.add(call);
    final failure = nextFailure;
    nextFailure = null;
    return failure == null ? Success(value()) : Failure(failure);
  }

  int get _unread => items.where((item) => item['read'] != true && item['status'] != 'ARCHIVED').length;

  bool _matches(Map<String, dynamic> item, InboxFilter filter) {
    final archived = item['status'] == 'ARCHIVED';
    if ((filter.view == InboxView.archived) != archived) return false;
    if (filter.view == InboxView.unread && item['read'] == true) return false;
    return filter.category == null || item['category'] == filter.category!.apiName;
  }

  Map<String, dynamic> _update(String id, Map<String, dynamic> Function(Map<String, dynamic>) change) {
    final index = items.indexWhere((item) => item['id'] == id);
    items[index] = change(items[index]);
    return items[index];
  }

  @override
  Future<Result<InboxPage>> inbox(InboxFilter filter, {required int page, required int pageSize}) async =>
      _answer('inbox:${filter.key}:$page', () {
        final matching = items.where((item) => _matches(item, filter)).toList();
        final slice = matching.skip((page - 1) * pageSize).take(pageSize).toList();
        return InboxPage(
          page: PagedResult(
            items: slice.map(AppNotification.fromJson).toList(),
            total: matching.length,
            page: page,
            pageSize: pageSize,
          ),
          unreadCount: _unread,
        );
      });

  @override
  Future<Result<int>> unreadCount() async => _answer('unreadCount', () => _unread);

  Future<Result<AppNotification>> _act(String id, String call, Map<String, dynamic> Function(Map<String, dynamic>) change) async =>
      _answer('$call:$id', () => AppNotification.fromJson(_update(id, change)));

  @override
  Future<Result<AppNotification>> markRead(String id) =>
      _act(id, 'read', (item) => {...item, 'read': true, if (item['status'] == 'UNREAD') 'status': 'READ'});

  @override
  Future<Result<AppNotification>> markUnread(String id) =>
      _act(id, 'unread', (item) => {...item, 'read': false, if (item['status'] == 'READ') 'status': 'UNREAD'});

  @override
  Future<Result<AppNotification>> archive(String id) => _act(id, 'archive', (item) => {...item, 'status': 'ARCHIVED'});

  @override
  Future<Result<AppNotification>> unarchive(String id) =>
      _act(id, 'unarchive', (item) => {...item, 'status': item['read'] == true ? 'READ' : 'UNREAD'});

  @override
  Future<Result<void>> delete(String id) async => _answer('delete:$id', () {
    items.removeWhere((item) => item['id'] == id);
  });

  @override
  Future<Result<int>> readAll() async => _answer('readAll', () {
    for (var i = 0; i < items.length; i++) {
      items[i] = {...items[i], 'read': true, if (items[i]['status'] == 'UNREAD') 'status': 'READ'};
    }
    return 0;
  });

  @override
  Future<Result<NotificationPreferences>> preferences() async =>
      _answer('preferences', () => NotificationPreferences.fromJson(preferencesJson!));

  @override
  Future<Result<NotificationPreferences>> updatePreferences(PreferencesChange change, {required int version}) async {
    final body = change.toJson(version);
    preferenceChanges.add(body);
    return _answer('updatePreferences', () {
      final current = preferencesJson!;
      preferencesJson = {
        ...current,
        'status': 'CUSTOM',
        'version': (current['version'] as int) + 1,
        if (body['channels'] case final Map<String, dynamic> channels)
          'channels': {...current['channels'] as Map<String, dynamic>, ...channels},
        if (body['categories'] case final Map<String, dynamic> categories)
          'categories': {...current['categories'] as Map<String, dynamic>, ...categories},
        if (body.containsKey('quietHours')) 'quietHours': body['quietHours'],
      };
      return NotificationPreferences.fromJson(preferencesJson!);
    });
  }

  @override
  Future<Result<NotificationPreferences>> resetPreferences() async => _answer('resetPreferences', () {
    preferencesJson = {
      ...preferencesJson!,
      'status': 'DEFAULT',
      'quietHours': null,
      'channels': {'PUSH': true, 'EMAIL': true, 'SMS': true},
    };
    return NotificationPreferences.fromJson(preferencesJson!);
  });

  @override
  Future<Result<String>> registerDevice(String token, String platform) async => _answer('registerDevice:$token:$platform', () => 'd1');

  @override
  Future<Result<void>> removeDevice(String id) async => _answer('removeDevice:$id', () {});
}
