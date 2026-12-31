import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api_client.dart';

enum LiveEventType { connected, message, read, presence }

/// Something changed on the server: what to read again, never the content.
@immutable
class LiveEvent {
  const LiveEvent(this.type, {this.bookingId});

  /// Null for a heartbeat or a kind added by a newer API.
  static LiveEvent? fromJson(Map<String, dynamic> json) => switch (json['type']) {
        'MESSAGE' => LiveEvent(LiveEventType.message, bookingId: json['bookingId'] as String?),
        'READ' => LiveEvent(LiveEventType.read, bookingId: json['bookingId'] as String?),
        'PRESENCE' => const LiveEvent(LiveEventType.presence),
        _ => null,
      };

  final LiveEventType type;
  final String? bookingId;

  bool concerns(String bookingId) => this.bookingId == null || this.bookingId == bookingId;
}

abstract interface class LiveChannel {
  Stream<LiveEvent> get events;

  /// False: the screens ask the API at regular intervals instead.
  bool get isConnected;

  void open();
  void close();
}

/// `GET /me/live`, server-sent events (docs/api/MFC-12.md « En direct »). Opens
/// again by itself, less and less often while the server cannot be reached.
class SseLiveChannel implements LiveChannel {
  SseLiveChannel(this._dio);

  static const _firstDelay = Duration(seconds: 1);
  static const _longestDelay = Duration(minutes: 1);

  /// The API sends a heartbeat every 25 s.
  static const _silence = Duration(seconds: 60);

  final Dio _dio;
  final _events = StreamController<LiveEvent>.broadcast();
  CancelToken? _request;
  StreamSubscription<String>? _lines;
  Timer? _retry;
  Duration _delay = _firstDelay;
  bool _connected = false;

  @override
  Stream<LiveEvent> get events => _events.stream;

  @override
  bool get isConnected => _connected;

  @override
  void open() {
    if (_request == null) unawaited(_connect());
  }

  @override
  void close() {
    _retry?.cancel();
    _request?.cancel();
    _request = null;
    unawaited(_lines?.cancel());
    _lines = null;
    _connected = false;
    _delay = _firstDelay;
  }

  Future<void> _connect() async {
    final request = _request = CancelToken();
    bool isCurrent() => identical(request, _request);
    try {
      final response = await _dio.get<ResponseBody>(
        '/me/live',
        cancelToken: request,
        options: Options(
          responseType: ResponseType.stream,
          receiveTimeout: _silence,
          headers: {'Accept': 'text/event-stream'},
        ),
      );
      if (!isCurrent()) return;
      _connected = true;
      _delay = _firstDelay;
      _events.add(const LiveEvent(LiveEventType.connected));
      _lines = response.data!.stream
          .cast<List<int>>()
          .transform(utf8.decoder)
          .transform(const LineSplitter())
          .listen(
            _read,
            onError: (Object _) => isCurrent() ? _reconnect() : null,
            onDone: () => isCurrent() ? _reconnect() : null,
            cancelOnError: true,
          );
    } on DioException {
      if (isCurrent()) _reconnect();
    }
  }

  void _read(String line) {
    if (!line.startsWith('data:')) return;
    try {
      final event = LiveEvent.fromJson(jsonDecode(line.substring(5)) as Map<String, dynamic>);
      if (event != null) _events.add(event);
    } on FormatException {
      // A cut line: the next event carries on.
    }
  }

  void _reconnect() {
    _connected = false;
    _retry?.cancel();
    _retry = Timer(_delay, () => unawaited(_connect()));
    final next = _delay * 2;
    _delay = next > _longestDelay ? _longestDelay : next;
  }
}

final liveChannelProvider = Provider<LiveChannel>((ref) {
  final channel = SseLiveChannel(ref.watch(dioProvider));
  ref.onDispose(channel.close);
  return channel;
});
