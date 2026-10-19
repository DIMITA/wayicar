import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/settings/data/api_settings_repository.dart';
import 'package:wayicar/features/settings/domain/security_event.dart';
import 'package:wayicar/features/settings/domain/user_settings.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../../../helpers/fixtures.dart';

Object? _body(RequestOptions options) =>
    options.data is String ? jsonDecode(options.data as String) : options.data;

void main() {
  late FakeHttpAdapter adapter;
  late ApiSettingsRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiSettingsRepository(fakeDio(adapter));
  });

  test('parses and serializes settings', () {
    final settings = UserSettings.fromJson(settingsJson());
    expect(settings.language, AppLanguage.fr);
    expect(settings.channels.sms, isTrue);
    expect(settings.privacy.showCity, isFalse);
    expect(settings.defaultCity, 'Cotonou');
    expect(settings.securityNotificationsMandatory, isTrue);
    expect(settings.toJson(), settingsJson()..remove('securityNotificationsMandatory'));
  });

  test('fetch reads GET /me/settings', () async {
    adapter.enqueueJson(200, settingsJson());

    final result = await repository.fetch();

    expect((result as Success<UserSettings>).value.gpsAllowed, isFalse);
    expect(adapter.requests.single.path, '/me/settings');
  });

  test('update patches the whole settings object', () async {
    final updated = UserSettings.fromJson(settingsJson(sms: false));
    adapter.enqueueJson(200, settingsJson(sms: false));

    final result = await repository.update(updated);

    expect((result as Success<UserSettings>).value.channels.sms, isFalse);
    expect(adapter.requests.single.method, 'PATCH');
    expect(
      _body(adapter.requests.single),
      settingsJson(sms: false)..remove('securityNotificationsMandatory'),
    );
  });

  test('reset posts to /me/settings/reset', () async {
    adapter.enqueueJson(200, settingsJson());

    await repository.reset();

    expect(adapter.requests.single.path, '/me/settings/reset');
    expect(adapter.requests.single.method, 'POST');
  });

  test('changePassword posts current and new password', () async {
    adapter.enqueueJson(204);

    final result = await repository.changePassword(current: 'old-password', next: 'new-password-1');

    expect(result, isA<Success<void>>());
    expect(_body(adapter.requests.single), {
      'currentPassword': 'old-password',
      'newPassword': 'new-password-1',
    });
  });

  test('deactivate surfaces ACTIVE_RESERVATION', () async {
    adapter.enqueueJson(409, {
      'statusCode': 409,
      'code': 'ACTIVE_RESERVATION',
      'message': 'Vous avez une réservation en cours.',
    });

    final result = await repository.deactivate('pwd');

    expect((result as Failure).failure.code, 'ACTIVE_RESERVATION');
    expect(_body(adapter.requests.single), {'password': 'pwd'});
  });

  test('securityEvents parses the list', () async {
    adapter.enqueueJson(200, [
      {
        'id': 'e1',
        'type': 'LOGIN_SUCCEEDED',
        'occurredAt': '2026-10-19T08:30:00.000Z',
        'ipMasked': '197.234.x.x',
        'device': 'iPhone',
        'result': 'SUCCESS',
      },
    ]);

    final result = await repository.securityEvents();

    final events = (result as Success<List<SecurityEvent>>).value;
    expect(events.single.type, 'LOGIN_SUCCEEDED');
    expect(events.single.isFailure, isFalse);
    expect(events.single.occurredAt, DateTime.utc(2026, 10, 19, 8, 30));
    expect(events.single.label, 'Connexion réussie');
  });

  test('labels every security event type sent by the API', () {
    const types = [
      'REGISTERED', 'LOGIN_SUCCEEDED', 'LOGIN_FAILED', 'ACCOUNT_LOCKED', 'LOGOUT',
      'LOGOUT_ALL', 'REFRESH_TOKEN_REUSED', 'PASSWORD_CHANGED', 'PASSWORD_CHANGE_FAILED',
      'PASSWORD_RESET_REQUESTED', 'PASSWORD_RESET', 'OTP_FAILED', 'EMAIL_CHANGE_REQUESTED',
      'EMAIL_VERIFIED', 'PROFILE_UPDATED', 'ROLE_ADDED', 'ACCOUNT_DEACTIVATED',
      'ACCOUNT_SUSPENDED', 'ACCOUNT_REACTIVATED', 'ADMIN_ACTION_DENIED',
    ];
    for (final type in types) {
      final event = SecurityEvent(
        id: type, type: type, occurredAt: DateTime(2026), ipMasked: null, device: null, result: 'SUCCESS',
      );
      expect(event.label, isNot('Événement de sécurité'), reason: type);
    }
  });

  test('flags failed security events', () {
    final event = SecurityEvent(
      id: 'e', type: 'LOGIN_FAILED', occurredAt: DateTime(2026), ipMasked: null, device: null, result: 'FAILURE',
    );
    expect(event.isFailure, isTrue);
  });
}
