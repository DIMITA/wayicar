import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/auth_interceptor.dart';
import 'package:wayicar/core/storage/token_storage.dart';

import '../../helpers/fake_http_adapter.dart';
import '../../helpers/in_memory_token_storage.dart';

void main() {
  late FakeHttpAdapter adapter;
  late Dio dio;
  late InMemoryTokenStorage storage;
  late int refreshCalls;
  late int expiredCalls;
  late Future<AuthTokens?> Function(String refreshToken) refreshImpl;

  setUp(() {
    adapter = FakeHttpAdapter();
    dio = fakeDio(adapter);
    storage = InMemoryTokenStorage(const AuthTokens(accessToken: 'a1', refreshToken: 'r1'));
    refreshCalls = 0;
    expiredCalls = 0;
    refreshImpl = (_) async => const AuthTokens(accessToken: 'a2', refreshToken: 'r2');
    dio.interceptors.add(AuthInterceptor(
      dio: dio,
      storage: storage,
      refresh: (token) {
        refreshCalls++;
        return refreshImpl(token);
      },
      onSessionExpired: () => expiredCalls++,
    ));
  });

  test('attaches the bearer access token', () async {
    adapter.enqueueJson(200, {});

    await dio.get<void>('/me');

    expect(adapter.requests.single.headers['Authorization'], 'Bearer a1');
  });

  test('sends no Authorization header without a session', () async {
    storage.tokens = null;
    adapter.enqueueJson(200, {});

    await dio.get<void>('/me');

    expect(adapter.requests.single.headers.containsKey('Authorization'), isFalse);
  });

  test('on 401 refreshes once, stores rotated tokens and replays the request', () async {
    adapter
      ..enqueueJson(401, {'code': 'UNAUTHORIZED'})
      ..enqueueJson(200, {'id': 'u1'});

    final response = await dio.get<Map<String, dynamic>>('/me');

    expect(response.data, {'id': 'u1'});
    expect(refreshCalls, 1);
    expect(storage.tokens?.accessToken, 'a2');
    expect(storage.tokens?.refreshToken, 'r2');
    expect(adapter.requests.last.headers['Authorization'], 'Bearer a2');
  });

  test('concurrent 401s share a single refresh call', () async {
    final gate = Completer<AuthTokens?>();
    refreshImpl = (_) => gate.future;
    adapter
      ..enqueueJson(401)
      ..enqueueJson(401)
      ..enqueueJson(200, {'n': 1})
      ..enqueueJson(200, {'n': 2});

    final first = dio.get<void>('/a');
    final second = dio.get<void>('/b');
    await pumpEventQueue();
    gate.complete(const AuthTokens(accessToken: 'a2', refreshToken: 'r2'));
    await Future.wait([first, second]);

    expect(refreshCalls, 1);
  });

  test('logs out when the refresh token is rejected', () async {
    refreshImpl = (_) async => null;
    adapter.enqueueJson(401);

    await expectLater(dio.get<void>('/me'), throwsA(isA<DioException>()));

    expect(expiredCalls, 1);
    expect(storage.tokens, isNull);
  });

  test('keeps the session when the refresh fails for network reasons', () async {
    refreshImpl = (_) async => throw DioException(
          requestOptions: RequestOptions(path: '/auth/refresh'),
          type: DioExceptionType.connectionError,
        );
    adapter.enqueueJson(401);

    await expectLater(dio.get<void>('/me'), throwsA(isA<DioException>()));

    expect(expiredCalls, 0);
    expect(storage.tokens?.accessToken, 'a1');
  });

  test('does not loop when the replayed request is also unauthorized', () async {
    adapter
      ..enqueueJson(401)
      ..enqueueJson(401);

    await expectLater(dio.get<void>('/me'), throwsA(isA<DioException>()));

    expect(refreshCalls, 1);
    expect(adapter.requests, hasLength(2));
  });

  test('ignores 401 on unauthenticated calls such as login', () async {
    storage.tokens = null;
    adapter.enqueueJson(401, {'code': 'INVALID_CREDENTIALS'});

    await expectLater(dio.post<void>('/auth/login'), throwsA(isA<DioException>()));

    expect(refreshCalls, 0);
    expect(expiredCalls, 0);
  });

  test('an anonymous request carries no session', () async {
    adapter.enqueueJson(200, {});

    await dio.get<void>('/search/vehicles', options: Options(extra: AuthInterceptor.anonymous));

    expect(adapter.requests.single.headers.containsKey('Authorization'), isFalse);
  });
}
