import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/retry_interceptor.dart';

import '../../helpers/fake_http_adapter.dart';

void main() {
  late FakeHttpAdapter adapter;
  late Dio dio;
  late List<Duration> waits;

  setUp(() {
    adapter = FakeHttpAdapter();
    dio = fakeDio(adapter);
    waits = [];
    dio.interceptors.add(RetryInterceptor(
      dio: dio,
      delay: (d) async => waits.add(d),
    ));
  });

  test('retries a GET on connection error with exponential backoff', () async {
    adapter
      ..enqueueError(DioExceptionType.connectionError)
      ..enqueueError(DioExceptionType.connectionTimeout)
      ..enqueueJson(200, {'ok': true});

    final response = await dio.get<Map<String, dynamic>>('/me');

    expect(response.data, {'ok': true});
    expect(adapter.requests, hasLength(3));
    expect(waits, [
      const Duration(milliseconds: 500),
      const Duration(seconds: 1),
    ]);
  });

  test('gives up after three retries', () async {
    for (var i = 0; i < 4; i++) {
      adapter.enqueueError(DioExceptionType.receiveTimeout);
    }

    await expectLater(
      dio.get<void>('/me'),
      throwsA(isA<DioException>().having((e) => e.type, 'type', DioExceptionType.receiveTimeout)),
    );
    expect(adapter.requests, hasLength(4));
    expect(waits, hasLength(3));
  });

  test('does not retry a POST without Idempotency-Key', () async {
    adapter.enqueueError(DioExceptionType.connectionError);

    await expectLater(dio.post<void>('/auth/login'), throwsA(isA<DioException>()));
    expect(adapter.requests, hasLength(1));
  });

  test('retries a POST carrying an Idempotency-Key', () async {
    adapter
      ..enqueueError(DioExceptionType.connectionError)
      ..enqueueJson(201, {'id': 1});

    final response = await dio.post<Map<String, dynamic>>(
      '/bookings',
      options: Options(headers: {'Idempotency-Key': 'k-1'}),
    );

    expect(response.statusCode, 201);
    expect(adapter.requests, hasLength(2));
  });

  test('does not retry a PATCH', () async {
    adapter.enqueueError(DioExceptionType.connectionError);

    await expectLater(dio.patch<void>('/me'), throwsA(isA<DioException>()));
    expect(adapter.requests, hasLength(1));
  });

  test('does not retry an HTTP error response', () async {
    adapter.enqueueJson(500, {'code': 'X'});

    await expectLater(dio.get<void>('/me'), throwsA(isA<DioException>()));
    expect(adapter.requests, hasLength(1));
  });
}
