import 'dart:async';
import 'package:socket_io_client/socket_io_client.dart' as io;

class RealtimeEvent {
  final String type;
  final String? vehicleId;
  final String? status;
  final String? summary;
  final String? rejectReason;

  RealtimeEvent._({
    required this.type,
    this.vehicleId,
    this.status,
    this.summary,
    this.rejectReason,
  });

  factory RealtimeEvent.vehicleStatusChanged({
    String? vehicleId,
    required String status,
    String? summary,
    String? rejectReason,
  }) =>
      RealtimeEvent._(
        type: 'vehicle.statusChanged',
        vehicleId: vehicleId,
        status: status,
        summary: summary,
        rejectReason: rejectReason,
      );
}

class RealtimeClient {
  final String baseUrl;

  io.Socket? _socket;
  final _controller = StreamController<RealtimeEvent>.broadcast();

  RealtimeClient({required this.baseUrl});

  Stream<RealtimeEvent> get events => _controller.stream;

  bool get isConnected => _socket?.connected ?? false;

  void connect(String jwt) {
    if (_socket?.connected ?? false) return;
    final opts = io.OptionBuilder()
        .setTransports(['websocket'])
        .disableAutoConnect()
        .setAuth({'token': jwt})
        .build();
    final s = io.io('$baseUrl/ws', opts);
    s.on('vehicle.statusChanged', (data) {
      if (data is Map) {
        _controller.add(
          RealtimeEvent.vehicleStatusChanged(
            vehicleId: data['vehicleId'] as String?,
            status: (data['status'] as String?) ?? 'unknown',
            summary: data['summary'] as String?,
            rejectReason: data['rejectReason'] as String?,
          ),
        );
      }
    });
    s.connect();
    _socket = s;
  }

  void disconnect() {
    _socket?.dispose();
    _socket = null;
  }

  void injectForTest(RealtimeEvent event) => _controller.add(event);

  void dispose() {
    disconnect();
    _controller.close();
  }
}
