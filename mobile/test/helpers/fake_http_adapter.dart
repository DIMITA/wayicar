import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';

typedef FakeHandler = Future<ResponseBody> Function(RequestOptions options);

/// Dio adapter that answers from a queue of handlers and records requests.
class FakeHttpAdapter implements HttpClientAdapter {
  final List<FakeHandler> _handlers = [];
  final List<RequestOptions> requests = [];

  void enqueue(FakeHandler handler) => _handlers.add(handler);

  void enqueueJson(int status, [Object? body]) => enqueue((_) async => jsonBody(status, body));

  void enqueueError(DioExceptionType type) => enqueue(
        (options) async => throw DioException(requestOptions: options, type: type),
      );

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    requests.add(options);
    if (_handlers.isEmpty) {
      throw StateError('No fake response queued for ${options.method} ${options.path}');
    }
    final handler = _handlers.removeAt(0);
    // Consuming the body lets Dio report the upload progress.
    if (requestStream == null) return handler(options);
    return requestStream.drain<void>().then((_) => handler(options));
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody jsonBody(int status, [Object? body]) => ResponseBody.fromString(
      body == null ? '' : jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );

Dio fakeDio(FakeHttpAdapter adapter) =>
    Dio(BaseOptions(baseUrl: 'http://api.test'))..httpClientAdapter = adapter;
