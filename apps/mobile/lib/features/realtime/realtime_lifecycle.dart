import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../features/auth/application/auth_controller.dart';
import '../../features/auth/domain/auth_state.dart';
import 'realtime_provider.dart';

class RealtimeLifecycle extends ConsumerWidget {
  const RealtimeLifecycle({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen<AuthState>(authControllerProvider, (prev, next) async {
      final prevType = prev.runtimeType;
      final nextType = next.runtimeType;
      if (prevType == nextType) return;

      if (next is AuthAuthenticated) {
        final jwt = await ref.read(secureStorageProvider).readAccessToken();
        if (jwt == null) {
          debugPrint(
            '[RealtimeLifecycle] authenticated but access token is null — skipping connect',
          );
          return;
        }
        ref.read(realtimeClientProvider).connect(jwt);
      } else if (next is AuthUnauthenticated) {
        ref.read(realtimeClientProvider).disconnect();
      }
    });

    return child;
  }
}
