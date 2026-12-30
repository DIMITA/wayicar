import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The phone's push service (FCM). [data] of a push: `notificationId`,
/// `linkType`, `linkId`, as sent by the API.
abstract interface class PushMessaging {
  /// `ANDROID` or `IOS`, as the API registers devices.
  String get platform;

  /// Asks the user once; false when refused.
  Future<bool> requestPermission();

  Future<String?> token();

  Stream<String> get tokenRefreshes;

  /// Pushes tapped while the app ran in the background.
  Stream<Map<String, String>> get openedNotifications;

  /// Pushes received while the app is on screen.
  Stream<void> get foregroundMessages;

  /// The push whose tap launched the app, if any.
  Future<Map<String, String>?> initialNotification();
}

/// No push service (Firebase not configured, tests): nothing is registered.
class NoPushMessaging implements PushMessaging {
  const NoPushMessaging();

  @override
  String get platform => 'NONE';

  @override
  Future<bool> requestPermission() async => false;

  @override
  Future<String?> token() async => null;

  @override
  Stream<String> get tokenRefreshes => const Stream.empty();

  @override
  Stream<Map<String, String>> get openedNotifications => const Stream.empty();

  @override
  Stream<void> get foregroundMessages => const Stream.empty();

  @override
  Future<Map<String, String>?> initialNotification() async => null;
}

/// Overridden in `main` with FCM once Firebase is initialised.
final pushMessagingProvider = Provider<PushMessaging>((ref) => const NoPushMessaging());
