import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/storage/token_storage.dart';
import 'package:wayicar/features/auth/data/api_auth_repository.dart';
import 'package:wayicar/features/auth/domain/registration_request.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../../../helpers/fixtures.dart';
import '../../../helpers/in_memory_token_storage.dart';
import '../../../helpers/in_memory_user_cache.dart';

Object? _body(RequestOptions options) =>
    options.data is String ? jsonDecode(options.data as String) : options.data;

void main() {
  late FakeHttpAdapter adapter;
  late InMemoryTokenStorage tokens;
  late InMemoryUserCache cache;
  late ApiAuthRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    tokens = InMemoryTokenStorage();
    cache = InMemoryUserCache();
    repository = ApiAuthRepository(dio: fakeDio(adapter), tokens: tokens, userCache: cache);
  });

  group('registration', () {
    test('start posts the phone and returns the OTP lifetime', () async {
      adapter.enqueueJson(202, {'expiresInSeconds': 300});

      final result = await repository.startRegistration('+2290197123456');

      expect((result as Success<Duration>).value, const Duration(minutes: 5));
      expect(adapter.requests.single.path, '/auth/registration/start');
      expect(_body(adapter.requests.single), {'phone': '+2290197123456'});
    });

    test('start surfaces PHONE_ALREADY_USED', () async {
      adapter.enqueueJson(409, {
        'statusCode': 409,
        'code': 'PHONE_ALREADY_USED',
        'message': 'Ce numéro est déjà utilisé.',
      });

      final result = await repository.startRegistration('+2290197123456');

      expect((result as Failure).failure.code, 'PHONE_ALREADY_USED');
    });

    test('verify returns the registration token', () async {
      adapter.enqueueJson(200, {'registrationToken': 'reg-1'});

      final result = await repository.verifyRegistration(phone: '+2290197123456', code: '123456');

      expect((result as Success<String>).value, 'reg-1');
      expect(_body(adapter.requests.single), {'phone': '+2290197123456', 'code': '123456'});
    });

    test('complete sends the contract body, stores tokens and caches the user', () async {
      adapter.enqueueJson(201, authJson());

      final result = await repository.completeRegistration(const RegistrationRequest(
        registrationToken: 'reg-1',
        email: 'awa@example.com',
        password: 'soleil-de-cotonou',
        firstName: 'Awa',
        lastName: 'Diallo',
        roles: {UserRole.driver, UserRole.owner},
      ));

      expect(result, isA<Success<AppUser>>());
      final body = _body(adapter.requests.single) as Map;
      expect(adapter.requests.single.path, '/auth/registration/complete');
      expect(body['acceptTerms'], true);
      expect(body['roles'], unorderedEquals(['DRIVER', 'OWNER']));
      expect(body['registrationToken'], 'reg-1');
      expect(tokens.tokens, const AuthTokens(accessToken: 'a1', refreshToken: 'r1'));
      expect(cache.user?.id, 'u1');
    });
  });

  group('login', () {
    test('password login stores the session', () async {
      adapter.enqueueJson(200, authJson());

      final result = await repository.login(identifier: 'awa@example.com', password: 'x');

      expect(result, isA<Success<AppUser>>());
      expect(_body(adapter.requests.single), {'identifier': 'awa@example.com', 'password': 'x'});
      expect(tokens.tokens?.accessToken, 'a1');
    });

    test('login failure keeps no session', () async {
      adapter.enqueueJson(401, {
        'statusCode': 401,
        'code': 'INVALID_CREDENTIALS',
        'message': 'Identifiant ou mot de passe incorrect.',
      });

      final result = await repository.login(identifier: 'awa@example.com', password: 'x');

      expect((result as Failure).failure.message, 'Identifiant ou mot de passe incorrect.');
      expect(tokens.tokens, isNull);
    });

    test('OTP login requests then verifies a code', () async {
      adapter
        ..enqueueJson(202)
        ..enqueueJson(200, authJson());

      expect(await repository.requestLoginOtp('+2290197123456'), isA<Success<void>>());
      final result = await repository.verifyLoginOtp(phone: '+2290197123456', code: '654321');

      expect(result, isA<Success<AppUser>>());
      expect(adapter.requests.map((r) => r.path), ['/auth/login/otp/request', '/auth/login/otp/verify']);
      expect(tokens.tokens?.accessToken, 'a1');
    });
  });

  group('password reset', () {
    test('forgot returns the neutral server message', () async {
      adapter.enqueueJson(202, {'message': 'Si un compte correspondant existe, des instructions de réinitialisation ont été envoyées.'});

      final result = await repository.forgotPassword('awa@example.com');

      expect((result as Success<String>).value, startsWith('Si un compte correspondant existe'));
    });

    test('reset posts identifier, code and new password', () async {
      adapter.enqueueJson(204);

      final result = await repository.resetPassword(
        identifier: 'awa@example.com',
        code: '111111',
        newPassword: 'nouveau-mot-de-passe',
      );

      expect(result, isA<Success<void>>());
      expect(_body(adapter.requests.single), {
        'identifier': 'awa@example.com',
        'code': '111111',
        'newPassword': 'nouveau-mot-de-passe',
      });
    });
  });

  group('logout', () {
    setUp(() async {
      tokens.tokens = const AuthTokens(accessToken: 'a1', refreshToken: 'r1');
      cache.user = sampleUser();
    });

    test('clears the local session even when the server is unreachable', () async {
      adapter.enqueueError(DioExceptionType.connectionError);

      await repository.logout();

      expect(adapter.requests.single.path, '/auth/logout');
      expect(tokens.tokens, isNull);
      expect(cache.user, isNull);
    });

    test('logout-all clears the local session on success', () async {
      adapter.enqueueJson(204);

      final result = await repository.logoutAll();

      expect(result, isA<Success<void>>());
      expect(adapter.requests.single.path, '/auth/logout-all');
      expect(tokens.tokens, isNull);
    });

    test('logout-all keeps the session when it fails', () async {
      adapter.enqueueError(DioExceptionType.connectionError);

      final result = await repository.logoutAll();

      expect(result, isA<Failure<void>>());
      expect(tokens.tokens, isNotNull);
    });
  });

  test('refresh returns rotated tokens and null when rejected', () async {
    adapter
      ..enqueueJson(200, {'accessToken': 'a2', 'refreshToken': 'r2'})
      ..enqueueJson(401, {'statusCode': 401, 'code': 'REFRESH_TOKEN_INVALID', 'message': 'x'});

    expect(
      await ApiAuthRepository.refreshWith(fakeDio(adapter), 'r1'),
      const AuthTokens(accessToken: 'a2', refreshToken: 'r2'),
    );
    expect(await ApiAuthRepository.refreshWith(fakeDio(adapter), 'r2'), isNull);
  });
}
