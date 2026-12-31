import 'dart:async';

import 'package:wayicar/core/network/live_channel.dart';

/// Never touches the network; [emit] plays the server.
class FakeLiveChannel implements LiveChannel {
  final _events = StreamController<LiveEvent>.broadcast(sync: true);

  @override
  bool isConnected = false;

  @override
  Stream<LiveEvent> get events => _events.stream;

  @override
  void open() => isConnected = true;

  @override
  void close() => isConnected = false;

  void emit(LiveEvent event) => _events.add(event);
}
