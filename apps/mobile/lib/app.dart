import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/application/auth_controller.dart';
import 'features/auth/domain/auth_state.dart';
import 'features/notifications/application/fcm_controller.dart';
import 'features/realtime/realtime_lifecycle.dart';

class CarpoolApp extends ConsumerWidget {
  const CarpoolApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    // Side-effect: when authenticated, ensure FCM token is registered
    ref.listen<AuthState>(authControllerProvider, (prev, next) {
      if (next is AuthAuthenticated) {
        ref.read(fcmInitProvider);
      }
    });
    return RealtimeLifecycle(
      child: MaterialApp.router(
        debugShowCheckedModeBanner: false,
        title: 'carPool',
        theme: buildAppTheme(),
        locale: const Locale('fr'),
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        supportedLocales: const [Locale('fr'), Locale('en')],
        routerConfig: router,
      ),
    );
  }
}
