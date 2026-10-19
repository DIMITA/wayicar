import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/session_events.dart';
import '../data/auth_providers.dart';

enum SessionStatus { authenticated, unauthenticated }

/// Restored in `main` from secure storage before the first frame.
final initialSessionProvider = Provider<SessionStatus>(
  (ref) => throw UnimplementedError('initialSessionProvider must be overridden'),
);

class SessionController extends Notifier<SessionStatus> {
  @override
  SessionStatus build() {
    final subscription = ref
        .watch(sessionEventsProvider)
        .expired
        .listen((_) => state = SessionStatus.unauthenticated);
    ref.onDispose(subscription.cancel);
    return ref.read(initialSessionProvider);
  }

  void signedIn() => state = SessionStatus.authenticated;

  Future<void> logout() async {
    await ref.read(authRepositoryProvider).logout();
    state = SessionStatus.unauthenticated;
  }

  /// The server already ended the session (logout-all, deactivation).
  void ended() => state = SessionStatus.unauthenticated;
}

final sessionControllerProvider =
    NotifierProvider<SessionController, SessionStatus>(SessionController.new);
