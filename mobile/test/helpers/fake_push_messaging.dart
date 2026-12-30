import 'dart:async';

import 'package:wayicar/features/notifications/domain/push_messaging.dart';

/// The phone's push service, driven by the test.
class FakePushMessaging implements PushMessaging {
  bool permission = true;

  /// Thrown by the next permission request or token read (FCM unavailable).
  Exception? failure;
  String? currentToken = 'tok1';
  Map<String, String>? launchedFrom;
  final refreshes = StreamController<String>.broadcast();
  final opened = StreamController<Map<String, String>>.broadcast();
  final received = StreamController<void>.broadcast();

  @override
  String get platform => 'ANDROID';

  @override
  Future<bool> requestPermission() async {
    if (failure case final error?) throw error;
    return permission;
  }

  @override
  Future<String?> token() async {
    if (failure case final error?) throw error;
    return currentToken;
  }

  @override
  Stream<String> get tokenRefreshes => refreshes.stream;

  @override
  Stream<Map<String, String>> get openedNotifications => opened.stream;

  @override
  Stream<void> get foregroundMessages => received.stream;

  @override
  Future<Map<String, String>?> initialNotification() async => launchedFrom;
}
