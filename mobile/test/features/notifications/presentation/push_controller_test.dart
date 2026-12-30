import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:wayicar/core/router/app_router.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/features/notifications/data/notifications_providers.dart';
import 'package:wayicar/features/notifications/domain/push_messaging.dart';
import 'package:wayicar/features/notifications/presentation/push_controller.dart';

import '../../../helpers/fake_notifications_repository.dart';
import '../../../helpers/fake_push_messaging.dart';
import '../../../helpers/test_container.dart';

void main() {
  late FakePushMessaging push;
  late FakeNotificationsRepository repository;
  late GoRouter router;

  setUp(() {
    push = FakePushMessaging();
    repository = FakeNotificationsRepository();
    router = GoRouter(initialLocation: '/explore', routes: [
      GoRoute(path: '/explore', builder: (_, _) => const Text('Explorer')),
      GoRoute(path: '/bookings/:id', builder: (_, state) => Text('Réservation ${state.pathParameters['id']}')),
    ]);
  });

  /// [tester]: in widget tests, whose fake time never drains the event queue.
  Future<dynamic> start({bool signedIn = true, WidgetTester? tester}) async {
    final container = makeContainer(signedIn: signedIn, overrides: [
      pushMessagingProvider.overrideWithValue(push),
      notificationsRepositoryProvider.overrideWithValue(repository),
      routerProvider.overrideWithValue(router),
    ]);
    addTearDown(container.dispose);
    container.listen(pushControllerProvider, (_, _) {});
    if (tester == null) {
      await pumpEventQueue();
    } else {
      await tester.pumpAndSettle();
    }
    return container;
  }

  test('registers the device token once signed in', () async {
    final container = await start();

    expect(repository.calls, contains('registerDevice:tok1:ANDROID'));
    expect(container.read(pushControllerProvider), 'd1');
  });

  test('registers nothing when the user refuses notifications', () async {
    push.permission = false;

    await start();

    expect(repository.calls.where((call) => call.startsWith('registerDevice')), isEmpty);
  });

  test('runs without push when the phone’s push service fails', () async {
    push.failure = Exception('A request for permissions is already running');

    final container = await start();

    expect(container.read(pushControllerProvider), isNull);
    expect(repository.calls.where((call) => call.startsWith('registerDevice')), isEmpty);
  });

  test('registers nothing while signed out, then at sign-in', () async {
    final container = await start(signedIn: false);
    expect(repository.calls.where((call) => call.startsWith('registerDevice')), isEmpty);

    container.read(sessionControllerProvider.notifier).signedIn();
    await pumpEventQueue();

    expect(repository.calls, contains('registerDevice:tok1:ANDROID'));
  });

  test('registers the new token when FCM rotates it', () async {
    await start();

    push.refreshes.add('tok2');
    await pumpEventQueue();

    expect(repository.calls, contains('registerDevice:tok2:ANDROID'));
  });

  test('forgets the device when the session ends', () async {
    final container = await start();

    container.read(sessionControllerProvider.notifier).ended();
    await pumpEventQueue();

    expect(repository.calls, contains('removeDevice:d1'));
    expect(container.read(pushControllerProvider), isNull);
  });

  test('a push received in the app refreshes the unread badge', () async {
    await start();
    repository.calls.clear();

    push.received.add(null);
    await pumpEventQueue();

    expect(repository.calls, contains('unreadCount'));
  });

  testWidgets('a tapped push opens the screen it links to', (tester) async {
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    await start(tester: tester);

    push.opened.add({'notificationId': 'n1', 'linkType': 'BOOKING', 'linkId': 'b1'});
    await tester.pumpAndSettle();

    expect(find.text('Réservation b1'), findsOneWidget);
  });

  testWidgets('the push that launched the app opens its screen', (tester) async {
    push.launchedFrom = {'notificationId': 'n1', 'linkType': 'BOOKING', 'linkId': 'b2'};
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));

    await start(tester: tester);
    await tester.pumpAndSettle();

    expect(find.text('Réservation b2'), findsOneWidget);
  });
}
