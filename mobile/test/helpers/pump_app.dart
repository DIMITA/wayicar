import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/live_channel.dart';
import 'package:wayicar/core/theme/app_theme.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/features/notifications/data/notifications_providers.dart';
import 'package:wayicar/features/notifications/domain/notifications_repository.dart';
import 'package:wayicar/features/reviews/data/reviews_providers.dart';
import 'package:wayicar/features/reviews/domain/reviews_repository.dart';
import 'package:wayicar/shared/widgets/app_map.dart';
import 'package:wayicar/shared/widgets/network_photo.dart';

import '../features/payments/payment_fakes.dart';
import 'fake_live_channel.dart';
import 'fake_notifications_repository.dart';
import 'fake_reviews_repository.dart';

/// Reference phone of the Figma file (393 × 852).
void usePhoneSurface(WidgetTester tester) {
  tester.view.physicalSize = const Size(393 * 3, 852 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
}

/// [notifications]: the centre and the badge; empty when not given.
/// [reviews]: the reviews of the profile, the vehicle sheet and the return; empty when not given.
List<Override> baseOverrides({
  bool signedIn = false,
  bool online = true,
  NotificationsRepository? notifications,
  ReviewsRepository? reviews,
  ImageProvider Function(String url) images = NetworkImage.new,
  Widget mapTiles = const SizedBox.shrink(),
}) =>
    [
      initialSessionProvider.overrideWithValue(
        signedIn ? SessionStatus.authenticated : SessionStatus.unauthenticated,
      ),
      connectivityProvider.overrideWith((ref) => Stream.value(online)),
      // No disk cache nor tile server in widget tests.
      networkImageFactoryProvider.overrideWithValue(images),
      mapTileLayerProvider.overrideWithValue(mapTiles),
      liveChannelProvider.overrideWithValue(FakeLiveChannel()),
      // The unread badge polls the API: no timer left pending.
      unreadPollIntervalProvider.overrideWithValue(null),
      notificationsRepositoryProvider.overrideWithValue(notifications ?? FakeNotificationsRepository()),
      notificationsLocalStoreProvider.overrideWithValue(InMemoryOfflineCopyStore()),
      reviewsRepositoryProvider.overrideWithValue(reviews ?? FakeReviewsRepository()),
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
  NotificationsRepository? notifications,
  ReviewsRepository? reviews,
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
    overrides: [
      ...baseOverrides(signedIn: signedIn, online: online, notifications: notifications, reviews: reviews),
      ...overrides,
    ],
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
