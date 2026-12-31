import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/multipart_uploader.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/messaging/data/api_messaging_repository.dart';
import 'package:wayicar/features/messaging/domain/messaging_repository.dart';

import '../../helpers/fake_http_adapter.dart';

void main() {
  late FakeHttpAdapter adapter;
  late ApiMessagingRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiMessagingRepository(dio: fakeDio(adapter), delay: (_) async {});
  });

  RequestOptions request() => adapter.requests.last;

  test('the list sends the filter and the search', () async {
    adapter.enqueueJson(200, const {'items': <Object>[]});
    await repository.conversations(const ConversationQuery(text: 'Awa', unreadOnly: true), page: 2);
    expect(request().path, '/me/conversations');
    expect(request().queryParameters, {'filter': 'UNREAD', 'q': 'Awa', 'page': 2, 'pageSize': 20});
  });

  test('a message carries its key', () async {
    adapter.enqueueJson(201, const <String, Object>{});
    await repository.send('b1', 'Bonjour', idempotencyKey: 'key-1');
    expect(request().path, '/bookings/b1/messages');
    expect(request().data, {'body': 'Bonjour'});
    expect(request().headers['Idempotency-Key'], 'key-1');
  });

  test('a photo is sent again with the same key after a cut', () async {
    adapter
      ..enqueueError(DioExceptionType.connectionError)
      ..enqueueJson(201, const <String, Object>{});
    final file = UploadFile(bytes: Uint8List(3), fileName: 'p.jpg', mediaType: 'image/jpeg');
    expect(await repository.sendFile('b1', file, idempotencyKey: 'key-2'), isA<Success<void>>());
    expect(adapter.requests.map((sent) => sent.headers['Idempotency-Key']), ['key-2', 'key-2']);
  });

  test('blocking and unblocking share one address', () async {
    adapter
      ..enqueueJson(204)
      ..enqueueJson(204);
    await repository.setBlocked('b1', blocked: true);
    await repository.setBlocked('b1', blocked: false);
    expect(adapter.requests.map((sent) => '${sent.method} ${sent.path}'), [
      'POST /bookings/b1/conversation/block',
      'DELETE /bookings/b1/conversation/block',
    ]);
  });

  test('arranging sends only what changes', () async {
    adapter.enqueueJson(204);
    await repository.arrange('b1', archived: true);
    expect(request().data, {'archived': true});
  });
}
