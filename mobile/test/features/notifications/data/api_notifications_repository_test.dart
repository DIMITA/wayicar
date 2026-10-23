import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/notifications/data/api_notifications_repository.dart';
import 'package:wayicar/features/notifications/domain/notification_models.dart';
import 'package:wayicar/features/notifications/domain/notification_rules.dart';
import 'package:wayicar/features/notifications/domain/notifications_repository.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../notification_fixtures.dart';

T valueOf<T>(Result<T> result) => (result as Success<T>).value;

void main() {
  late FakeHttpAdapter adapter;
  late ApiNotificationsRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiNotificationsRepository(dio: fakeDio(adapter));
  });

  RequestOptions last() => adapter.requests.last;

  test('reads a page of the centre with its unread count and filters', () async {
    adapter.enqueueJson(200, inboxJson([notificationJson()], total: 30, unreadCount: 12));
    final inbox = valueOf(
      await repository.inbox(
        const InboxFilter(view: InboxView.unread, category: NotificationCategory.payments),
        page: 2,
        pageSize: 20,
      ),
    );
    expect(inbox.unreadCount, 12);
    expect(inbox.page.items.single.title, 'Demande acceptée');
    expect(inbox.page.total, 30);
    expect(last().path, '/notifications');
    expect(last().queryParameters, {'unread': true, 'category': 'PAYMENTS', 'page': 2, 'pageSize': 20});
  });

  test('asks the archive', () async {
    adapter.enqueueJson(200, inboxJson(const []));
    await repository.inbox(const InboxFilter(view: InboxView.archived), page: 1, pageSize: 20);
    expect(last().queryParameters['view'], 'archived');
  });

  test('marks read, archives and deletes', () async {
    adapter
      ..enqueueJson(200, notificationJson(read: true, status: 'READ'))
      ..enqueueJson(200, notificationJson(read: true, status: 'ARCHIVED'))
      ..enqueueJson(204);
    expect(valueOf(await repository.markRead('n1')).read, isTrue);
    expect([last().method, last().path], ['POST', '/notifications/n1/read']);
    expect(valueOf(await repository.archive('n1')).archived, isTrue);
    expect(await repository.delete('n1'), isA<Success<void>>());
    expect([last().method, last().path], ['DELETE', '/notifications/n1']);
  });

  test('reports the refusal to archive an unread critical alert', () async {
    adapter.enqueueJson(409, {
      'statusCode': 409,
      'code': 'NOTIFICATION_CRITICAL_UNACKNOWLEDGED',
      'message': 'Lisez cette alerte importante avant de l’archiver ou de la supprimer.',
    });
    final result = await repository.archive('n1');
    expect((result as Failure).failure.code, 'NOTIFICATION_CRITICAL_UNACKNOWLEDGED');
  });

  test('marks everything read', () async {
    adapter.enqueueJson(200, {'updated': 3, 'unreadCount': 0});
    expect(valueOf(await repository.readAll()), 0);
    expect(last().path, '/notifications/read-all');
  });

  test('sends a preference change with the version on screen', () async {
    adapter.enqueueJson(200, preferencesJson(version: 4, status: 'CUSTOM'));
    final prefs = valueOf(
      await repository.updatePreferences(
        const PreferencesChange(
          channels: {NotificationChannel.sms: false},
          quietHours: QuietHours(start: '22:00', end: '07:00'),
        ),
        version: 3,
      ),
    );
    expect(prefs.version, 4);
    expect([last().method, last().path], ['PATCH', '/me/notification-preferences']);
    expect(last().data, {
      'version': 3,
      'channels': {'SMS': false},
      'quietHours': {'start': '22:00', 'end': '07:00'},
    });
  });

  test('removes the quiet hours with null', () {
    expect(const PreferencesChange(clearQuietHours: true).toJson(1), {'version': 1, 'quietHours': null});
  });

  test('registers and removes a push device', () async {
    adapter
      ..enqueueJson(201, {'id': 'd1', 'platform': 'ANDROID', 'createdAt': '2026-10-23T10:00:00Z'})
      ..enqueueJson(204);
    expect(valueOf(await repository.registerDevice('jeton', 'ANDROID')), 'd1');
    expect(last().data, {'token': 'jeton', 'platform': 'ANDROID'});
    await repository.removeDevice('d1');
    expect([last().method, last().path], ['DELETE', '/me/push-devices/d1']);
  });
}
