import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/app.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_router.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/payments/data/payments_local_store.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/screens/registration_done_screen.dart';
import 'package:wayicar/features/auth/presentation/screens/welcome_screen.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/features/notifications/domain/push_messaging.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/profile/presentation/screens/profile_screen.dart';
import 'package:wayicar/shared/widgets/offline_banner.dart';

import 'features/payments/payment_fakes.dart';
import 'helpers/fake_notifications_repository.dart';
import 'helpers/fake_push_messaging.dart';
import 'helpers/fixtures.dart';
import 'helpers/mocks.dart';
import 'helpers/pump_app.dart';

void main() {
  late MockAuthRepository auth;
  late MockProfileRepository profile;

  setUp(() {
    auth = MockAuthRepository();
    profile = MockProfileRepository();
    when(() => profile.cachedUser()).thenReturn(null);
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
  });

  Future<ProviderContainer> pumpApp(
    WidgetTester tester, {
    bool signedIn = false,
    bool online = true,
    FakeNotificationsRepository? notifications,
    List<Override> overrides = const [],
  }) async {
    usePhoneSurface(tester);
    await tester.pumpWidget(ProviderScope(
      retry: (_, _) => null,
      overrides: [
        ...baseOverrides(signedIn: signedIn, online: online, notifications: notifications),
        authRepositoryProvider.overrideWithValue(auth),
        profileRepositoryProvider.overrideWithValue(profile),
        paymentsLocalStoreProvider.overrideWithValue(InMemoryOfflineCopyStore()),
        ...overrides,
      ],
      child: const WayicarApp(),
    ));
    await tester.pumpAndSettle();
    return ProviderScope.containerOf(tester.element(find.byType(WayicarApp)));
  }

  testWidgets('a visitor starts on the welcome screen', (tester) async {
    await pumpApp(tester);

    expect(find.byType(WelcomeScreen), findsOneWidget);
  });

  testWidgets('a signed-in user starts on Explorer with the tab bar', (tester) async {
    await pumpApp(tester, signedIn: true);

    for (final tab in ['Explorer', 'Réservations', 'Messages', 'Profil']) {
      expect(find.text(tab), findsWidgets);
    }
    await tester.tap(find.text('Profil'));
    await tester.pumpAndSettle();
    expect(find.byType(ProfileScreen), findsOneWidget);
  });

  testWidgets('a signed-in user’s phone is registered for push notifications', (tester) async {
    final notifications = FakeNotificationsRepository();

    await pumpApp(
      tester,
      signedIn: true,
      notifications: notifications,
      overrides: [pushMessagingProvider.overrideWithValue(FakePushMessaging())],
    );

    expect(notifications.calls, contains('registerDevice:tok1:ANDROID'));
  });

  testWidgets('the protected screens send a visitor back to the welcome screen', (tester) async {
    final container = await pumpApp(tester);

    container.read(routerProvider).go(AppRoutes.settings);
    await tester.pumpAndSettle();

    expect(find.byType(WelcomeScreen), findsOneWidget);
  });

  testWidgets('an expired session returns to the welcome screen', (tester) async {
    final container = await pumpApp(tester, signedIn: true);
    await tester.tap(find.text('Profil'));
    await tester.pumpAndSettle();

    container.read(sessionControllerProvider.notifier).ended();
    await tester.pumpAndSettle();

    expect(find.byType(WelcomeScreen), findsOneWidget);
  });

  testWidgets('a visitor browses Explorer without an account', (tester) async {
    final container = await pumpApp(tester);

    container.read(routerProvider).go(AppRoutes.explore);
    await tester.pumpAndSettle();

    expect(find.text('Où allez-vous ?'), findsOneWidget);
    verifyNever(() => profile.fetchMe());
  });

  testWidgets('a password login lands on Explorer', (tester) async {
    when(() => auth.login(identifier: any(named: 'identifier'), password: any(named: 'password')))
        .thenAnswer((_) async => Success(sampleUser()));
    await pumpApp(tester);

    await tester.tap(find.widgetWithText(TextButton, 'J’ai déjà un compte'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).at(0), 'awa@example.com');
    await tester.enterText(find.byType(TextField).at(1), 'secret');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Se connecter'));
    await tester.pumpAndSettle();

    expect(find.text('Où allez-vous ?'), findsOneWidget);
  });

  testWidgets('a sign-up that signs in shows the confirmation', (tester) async {
    final container = await pumpApp(tester);
    container.read(routerProvider).go(AppRoutes.registerRole);
    await tester.pumpAndSettle();

    container.read(sessionControllerProvider.notifier).signedIn();
    await tester.pumpAndSettle();

    expect(find.byType(RegistrationDoneScreen), findsOneWidget);
  });

  testWidgets('shows the offline banner on every screen', (tester) async {
    await pumpApp(tester, online: false);

    expect(find.text(OfflineBanner.message), findsOneWidget);
    await tester.tap(find.widgetWithText(TextButton, 'J’ai déjà un compte'));
    await tester.pumpAndSettle();
    expect(find.text(OfflineBanner.message), findsOneWidget);
  });
}
