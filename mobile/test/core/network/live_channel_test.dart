import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/live_channel.dart';

class _Server implements HttpClientAdapter {
  final connections = <StreamController<Uint8List>>[];
  bool isDown = false;
  int attempts = 0;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? body, Future<void>? cancel) async {
    attempts++;
    if (isDown) throw DioException(requestOptions: options, type: DioExceptionType.connectionError);
    final connection = StreamController<Uint8List>();
    connections.add(connection);
    return ResponseBody(connection.stream, 200);
  }

  void write(String text) => connections.last.add(utf8.encode(text));

  @override
  void close({bool force = false}) {}
}

/// The request goes through several zero-length timers of Dio.
Future<void> settle(WidgetTester tester) async {
  for (var step = 0; step < 10; step++) {
    await tester.pump(const Duration(milliseconds: 1));
  }
}

void main() {
  late _Server server;
  late SseLiveChannel channel;
  late List<LiveEvent> events;

  setUp(() {
    server = _Server();
    channel = SseLiveChannel(Dio(BaseOptions(baseUrl: 'http://api.test'))..httpClientAdapter = server);
    events = [];
    channel.events.listen(events.add);
  });

  testWidgets('reads the events, even cut in two, and skips the heartbeat', (tester) async {
    channel.open();
    await settle(tester);
    expect(channel.isConnected, isTrue);
    server
      ..write('id: 1\ndata: {"type":"MES')
      ..write('SAGE","bookingId":"b1"}\n\n')
      ..write('data: {"type":"PING"}\n\ndata: {"type":"INCONNU"}\n\n');
    await settle(tester);
    expect(events.map((event) => event.type), [LiveEventType.connected, LiveEventType.message]);
    expect(events.last.bookingId, 'b1');
    channel.close();
    expect(channel.isConnected, isFalse);
    await tester.pump(const Duration(minutes: 2));
    expect(server.attempts, 1);
  });

  testWidgets('opens again when the server ends the connection', (tester) async {
    channel.open();
    await settle(tester);
    unawaited(server.connections.last.close());
    await settle(tester);
    expect(channel.isConnected, isFalse);
    await tester.pump(const Duration(seconds: 1));
    await settle(tester);
    expect(channel.isConnected, isTrue);
    channel.close();
  });

  testWidgets('tries less and less often', (tester) async {
    server.isDown = true;
    channel.open();
    await tester.pump();
    for (final seconds in [1, 2, 4]) {
      await tester.pump(Duration(seconds: seconds));
      await tester.pump();
    }
    expect(server.attempts, 4);
    await tester.pump(const Duration(seconds: 7));
    expect(server.attempts, 4);
    channel.close();
  });
}
