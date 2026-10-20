import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/multipart_uploader.dart';
import 'package:wayicar/core/network/result.dart';

import '../../helpers/fake_http_adapter.dart';

void main() {
  late FakeHttpAdapter adapter;
  late List<Duration> delays;
  late MultipartUploader uploader;

  final file = UploadFile(
    bytes: Uint8List.fromList([1, 2]),
    fileName: 'a.jpg',
    mediaType: 'image/jpeg',
  );

  setUp(() {
    adapter = FakeHttpAdapter();
    delays = [];
    uploader = MultipartUploader(
      dio: fakeDio(adapter),
      delay: (d) async => delays.add(d),
    );
  });

  Future<Result<String>> send({UploadProgress? onProgress}) => uploader.post(
    '/upload',
    () => MultipartUploader.form({'angle': 'FRONT'}, {'file': file}),
    (data) => (data as Map)['id'] as String,
    onProgress: onProgress,
  );

  test(
    'posts the fields and files, reports progress and parses the body',
    () async {
      adapter.enqueueJson(201, {'id': 'p1'});
      final progress = <double>[];

      final result = await send(onProgress: progress.add);

      expect((result as Success<String>).value, 'p1');
      final form = adapter.requests.single.data as FormData;
      expect(form.fields.single.value, 'FRONT');
      expect(form.files.single.key, 'file');
      expect(progress.last, 1);
    },
  );

  test('retries network failures with a fresh body and backoff', () async {
    adapter
      ..enqueueError(DioExceptionType.connectionError)
      ..enqueueError(DioExceptionType.connectionTimeout)
      ..enqueueJson(201, {'id': 'p2'});

    final result = await send();

    expect(result, isA<Success<String>>());
    expect(adapter.requests, hasLength(3));
    expect(delays, [const Duration(seconds: 1), const Duration(seconds: 2)]);
  });

  test('does not retry an API refusal', () async {
    adapter.enqueueJson(413, {
      'statusCode': 413,
      'code': 'FILE_TOO_LARGE',
      'message': 'Trop gros.',
    });

    final result = await send();

    expect((result as Failure<String>).failure.code, 'FILE_TOO_LARGE');
    expect(adapter.requests, hasLength(1));
  });

  test('sends the same Idempotency-Key on every attempt', () async {
    adapter
      ..enqueueError(DioExceptionType.connectionError)
      ..enqueueJson(201, {'id': 'p3'});

    await uploader.post(
      '/upload',
      () => MultipartUploader.form(const {}, {'file': file}),
      (data) => (data as Map)['id'] as String,
      idempotencyKey: 'k-u1',
    );

    expect(adapter.requests.map((r) => r.headers['Idempotency-Key']), ['k-u1', 'k-u1']);
  });

  test('waits and resends while the first upload is still in progress', () async {
    adapter
      ..enqueueJson(409, {'statusCode': 409, 'code': 'IDEMPOTENCY_REQUEST_IN_PROGRESS', 'message': 'En cours.'})
      ..enqueueJson(201, {'id': 'p4'});

    final result = await uploader.post(
      '/upload',
      () => MultipartUploader.form(const {}, {'file': file}),
      (data) => (data as Map)['id'] as String,
      idempotencyKey: 'k-u2',
    );

    expect((result as Success<String>).value, 'p4');
    expect(adapter.requests, hasLength(2));
    expect(delays, [MultipartUploader.inProgressDelay]);
  });
}
