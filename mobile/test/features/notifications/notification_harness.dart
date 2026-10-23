import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/clock.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';

import '../../helpers/fake_notifications_repository.dart';
import '../../helpers/pump_app.dart';
import '../bookings/booking_fakes.dart';
import 'notification_fixtures.dart';

/// A signed-in user `u1` with an in-memory centre and preferences.
class NotificationHarness {
  NotificationHarness({List<Map<String, dynamic>> items = const []})
    : repository = FakeNotificationsRepository(items: items, preferences: preferencesJson());

  final FakeNotificationsRepository repository;

  static const stubs = [
    '/bookings/:id',
    '/vehicles/:id',
    AppRoutes.kyc,
    AppRoutes.notificationPreferences,
  ];

  Future<GoRouter> pump(WidgetTester tester, Widget screen, {bool online = true}) => pumpScreen(
    tester,
    screen,
    signedIn: true,
    online: online,
    stubs: stubs,
    notifications: repository,
    overrides: [
      profileRepositoryProvider.overrideWithValue(profileOf(verifiedUser())),
      clockProvider.overrideWithValue(() => notificationsNow),
    ],
  );
}
