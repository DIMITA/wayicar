import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/theme/app_theme.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/shared/widgets/app_map.dart';
import 'package:wayicar/shared/widgets/network_photo.dart';

/// Reference phone of the Figma file (393 × 852).
void usePhoneSurface(WidgetTester tester) {
  tester.view.physicalSize = const Size(393 * 3, 852 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
}

List<Override> baseOverrides({bool signedIn = false, bool online = true}) => [
      initialSessionProvider.overrideWithValue(
        signedIn ? SessionStatus.authenticated : SessionStatus.unauthenticated,
      ),
      connectivityProvider.overrideWith((ref) => Stream.value(online)),
      // No disk cache nor tile server in widget tests.
      networkImageFactoryProvider.overrideWithValue(NetworkImage.new),
      mapTileLayerProvider.overrideWithValue(const SizedBox.shrink()),
    ];

/// Text shown by the stub destination of [path].
String stubFor(String path) => 'stub:$path';

/// Pumps [screen] at `/` with stub routes for every path it may navigate to.
Future<GoRouter> pumpScreen(
  WidgetTester tester,
  Widget screen, {
  List<Override> overrides = const [],
  List<String> stubs = const [],
  bool signedIn = false,
  bool online = true,
}) async {
  usePhoneSurface(tester);
  final router = GoRouter(
    initialLocation: '/',
    routes: [
      GoRoute(path: '/', builder: (_, _) => screen),
      for (final path in stubs)
        GoRoute(
          path: path,
          builder: (_, state) => Scaffold(body: Text(stubFor(path))),
        ),
    ],
  );
  await tester.pumpWidget(ProviderScope(
    retry: (_, _) => null,
    overrides: [...baseOverrides(signedIn: signedIn, online: online), ...overrides],
    child: MaterialApp.router(
      theme: AppTheme.light(),
      locale: const Locale('fr', 'FR'),
      supportedLocales: const [Locale('fr', 'FR')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      routerConfig: router,
    ),
  ));
  await tester.pumpAndSettle();
  return router;
}

/// Pumps a single widget inside a themed scaffold.
Future<void> pumpWidgetInApp(
  WidgetTester tester,
  Widget child, {
  List<Override> overrides = const [],
  bool online = true,
}) async {
  usePhoneSurface(tester);
  await tester.pumpWidget(ProviderScope(
    overrides: [...baseOverrides(online: online), ...overrides],
    child: MaterialApp(
      theme: AppTheme.light(),
      locale: const Locale('fr', 'FR'),
      supportedLocales: const [Locale('fr', 'FR')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      home: Scaffold(body: SingleChildScrollView(child: child)),
    ),
  ));
  await tester.pump();
}
