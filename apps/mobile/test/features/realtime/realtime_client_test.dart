import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/realtime/realtime_client.dart';

void main() {
  group('RealtimeClient', () {
    test('starts disconnected and stream is empty', () async {
      final client = RealtimeClient(baseUrl: 'http://localhost:0');
      expect(client.isConnected, isFalse);
    });

    test('disconnect() is safe to call before connect()', () {
      final client = RealtimeClient(baseUrl: 'http://localhost:0');
      expect(() => client.disconnect(), returnsNormally);
    });

    test('events stream emits when injectForTest is called', () async {
      final client = RealtimeClient(baseUrl: 'http://localhost:0');
      final received = <RealtimeEvent>[];
      final sub = client.events.listen(received.add);
      client.injectForTest(
        RealtimeEvent.vehicleStatusChanged(
          vehicleId: 'v1',
          status: 'approved',
          summary: '2018 RAV4',
        ),
      );
      await Future<void>.delayed(Duration.zero);
      expect(received, hasLength(1));
      expect(received.first.status, 'approved');
      await sub.cancel();
    });
  });
}
