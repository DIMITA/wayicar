import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/live_channel.dart';
import '../../auth/presentation/session_controller.dart';
import 'messaging_providers.dart';

/// Keeps the live connection open while someone is signed in and the
/// application is on screen: « En ligne » means just that (D-102).
class LiveController extends Notifier<void> {
  @override
  void build() {
    final channel = ref.watch(liveChannelProvider);
    var isVisible = true;
    void follow() {
      final isSignedIn = ref.read(sessionControllerProvider) == SessionStatus.authenticated;
      isSignedIn && isVisible ? channel.open() : channel.close();
    }

    void show({required bool visible}) {
      isVisible = visible;
      follow();
    }

    final lifecycle = AppLifecycleListener(
      onShow: () => show(visible: true),
      onHide: () => show(visible: false),
    );
    final events = channel.events.listen((event) {
      if (event.type == LiveEventType.message) ref.invalidate(conversationsProvider);
    });
    ref.onDispose(() {
      lifecycle.dispose();
      events.cancel();
    });
    ref.listen(sessionControllerProvider, (_, _) => follow());
    follow();
  }
}

final liveControllerProvider = NotifierProvider<LiveController, void>(LiveController.new);
