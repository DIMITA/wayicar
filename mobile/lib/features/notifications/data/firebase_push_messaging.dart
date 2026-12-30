import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import '../../../core/push/firebase_options.dart';
import '../domain/push_messaging.dart';

/// Starts Firebase for the push (D-061). Without options for this platform,
/// or if Firebase fails to start, the app runs without push.
Future<PushMessaging> startPushMessaging() async {
  final options = firebaseOptionsFor(defaultTargetPlatform);
  if (kIsWeb || options == null) return const NoPushMessaging();
  try {
    await Firebase.initializeApp(options: options);
  } on Exception catch (error) {
    debugPrint('Push indisponible : $error');
    return const NoPushMessaging();
  }
  final messaging = FirebaseMessaging.instance;
  // iOS: show the banner even while the app is on screen.
  await messaging.setForegroundNotificationPresentationOptions(alert: true, badge: true, sound: true);
  return FirebasePushMessaging(messaging);
}

class FirebasePushMessaging implements PushMessaging {
  FirebasePushMessaging(this._messaging);

  final FirebaseMessaging _messaging;

  @override
  String get platform => Platform.isIOS ? 'IOS' : 'ANDROID';

  @override
  Future<bool> requestPermission() async {
    final settings = await _messaging.requestPermission();
    return settings.authorizationStatus == AuthorizationStatus.authorized ||
        settings.authorizationStatus == AuthorizationStatus.provisional;
  }

  @override
  Future<String?> token() async {
    // iOS: no FCM token before APNs gives one (never on a simulator with Xcode 15).
    if (Platform.isIOS && await _messaging.getAPNSToken() == null) return null;
    return _messaging.getToken();
  }

  @override
  Stream<String> get tokenRefreshes => _messaging.onTokenRefresh;

  @override
  Stream<Map<String, String>> get openedNotifications => FirebaseMessaging.onMessageOpenedApp.map(_data);

  @override
  Stream<void> get foregroundMessages => FirebaseMessaging.onMessage.map((_) {});

  @override
  Future<Map<String, String>?> initialNotification() async {
    final message = await _messaging.getInitialMessage();
    return message == null ? null : _data(message);
  }

  static Map<String, String> _data(RemoteMessage message) =>
      {for (final entry in message.data.entries) entry.key: '${entry.value}'};
}
