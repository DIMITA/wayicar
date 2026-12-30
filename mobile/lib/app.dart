import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/kyc/presentation/kyc_required_listener.dart';
import 'features/notifications/presentation/push_controller.dart';
import 'shared/widgets/offline_banner.dart';

class WayicarApp extends ConsumerWidget {
  const WayicarApp({super.key});

  static const locale = Locale('fr', 'FR');

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    // Keeps push registration alive for the whole app (MFC-09C).
    ref.listen(pushControllerProvider, (_, _) {});
    return MaterialApp.router(
      title: 'Wayicar',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      locale: locale,
      supportedLocales: const [locale],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      routerConfig: router,
      builder: (_, child) => KycRequiredListener(
        router: router,
        child: OfflineBanner(child: child ?? const SizedBox.shrink()),
      ),
    );
  }
}
