import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../../../core/router/app_router.dart';
import '../../../core/router/open_location.dart';
import '../../auth/presentation/session_controller.dart';
import '../data/notifications_providers.dart';
import '../domain/notification_models.dart';
import '../domain/notification_rules.dart';
import '../domain/push_messaging.dart';
import 'notification_controllers.dart';

/// MFC-09C · push: registers this phone while signed in (state: the device
/// id given by the API), forgets it at sign-out, opens the screen of a
/// tapped push and refreshes the badge when one arrives on screen.
class PushController extends Notifier<String?> {
  PushMessaging get _push => ref.read(pushMessagingProvider);

  @override
  String? build() {
    final subscriptions = [
      _push.tokenRefreshes.listen((token) => _whenSignedIn(() => _register(token))),
      _push.foregroundMessages.listen((_) => ref.read(unreadCountProvider.notifier).refresh()),
      _push.openedNotifications.listen(_open),
    ];
    ref.onDispose(() {
      for (final subscription in subscriptions) {
        subscription.cancel();
      }
    });
    ref.listen(sessionControllerProvider, (_, status) => unawaited(_follow(status)));
    unawaited(Future.microtask(_start));
    return null;
  }

  Future<void> _start() async {
    await _follow(ref.read(sessionControllerProvider));
    if (await _push.initialNotification() case final data?) _open(data);
  }

  Future<void> _follow(SessionStatus status) async {
    if (status == SessionStatus.unauthenticated) return _forget();
    try {
      if (!await _push.requestPermission()) return;
      if (await _push.token() case final token?) await _register(token);
    } on Exception catch (error) {
      // No push service (no Google Play services, FCM unreachable): the app
      // still works, the inbox and SMS carry the notifications.
      debugPrint('Push indisponible : $error');
    }
  }

  void _whenSignedIn(void Function() action) {
    if (ref.read(sessionControllerProvider) == SessionStatus.authenticated) action();
  }

  Future<void> _register(String token) async {
    final result = await ref.read(notificationsRepositoryProvider).registerDevice(token, _push.platform);
    if (ref.mounted && result is Success<String>) state = result.value;
  }

  Future<void> _forget() async {
    final deviceId = state;
    if (deviceId == null) return;
    state = null;
    await ref.read(notificationsRepositoryProvider).removeDevice(deviceId);
  }

  void _open(Map<String, String> data) {
    final type = data['linkType'];
    final id = data['linkId'];
    final route = type == null || id == null ? null : routeForLink(NotificationLink(type: type, id: id));
    if (route != null) unawaited(ref.read(routerProvider).openLocation(route));
  }
}

final pushControllerProvider = NotifierProvider<PushController, String?>(PushController.new);
