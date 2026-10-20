import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/idempotency.dart';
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

  test('replays a keyed POST with the same Idempotency-Key', () async {
    adapter
      ..enqueueError(DioExceptionType.receiveTimeout)
      ..enqueueJson(201, {'id': 1});

    await dio.post<void>('/bookings', options: Options(headers: {'Idempotency-Key': 'k-7'}));

    expect(adapter.requests.map((r) => r.headers['Idempotency-Key']), ['k-7', 'k-7']);
  });

  test('waits and replays while the first request is still in progress (409)', () async {
    adapter
      ..enqueueJson(409, {'statusCode': 409, 'code': 'IDEMPOTENCY_REQUEST_IN_PROGRESS', 'message': 'En cours.'})
      ..enqueueJson(201, {'id': 1});

    final response = await dio.post<Map<String, dynamic>>(
      '/bookings',
      options: Options(headers: {'Idempotency-Key': 'k-8'}),
    );

    expect(response.data, {'id': 1});
    expect(adapter.requests.map((r) => r.headers['Idempotency-Key']), ['k-8', 'k-8']);
    expect(waits, [RetryInterceptor.inProgressDelay]);
  });

  test('does not replay a 409 that is not about idempotency', () async {
    adapter.enqueueJson(409, {'statusCode': 409, 'code': 'VEHICLE_UNAVAILABLE', 'message': 'Pris.'});

    await expectLater(
      dio.post<void>('/bookings', options: Options(headers: {'Idempotency-Key': 'k-9'})),
      throwsA(isA<DioException>()),
    );
    expect(adapter.requests, hasLength(1));
  });

  test('a replayed answer (Idempotent-Replayed) is a plain success', () async {
    adapter.enqueue(
      (_) async => ResponseBody.fromString(
        '{"id":"b1"}',
        201,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
          'idempotent-replayed': ['true'],
        },
      ),
    );

    final response = await dio.post<Map<String, dynamic>>(
      '/bookings',
      options: Options(headers: {'Idempotency-Key': 'k-10'}),
    );

    expect(response.data, {'id': 'b1'});
    expect(isIdempotentReplay(response), isTrue);
  });
}
