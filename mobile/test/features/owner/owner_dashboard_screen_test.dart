import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/owner/presentation/screens/owner_dashboard_screen.dart';
import 'package:wayicar/features/vehicles/data/vehicle_local_store.dart';
import 'package:wayicar/features/vehicles/data/vehicle_providers.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../helpers/fixtures.dart';
import '../../helpers/pump_app.dart';
import '../bookings/booking_fakes.dart';
import '../bookings/booking_fixtures.dart';
import '../bookings/booking_screen_harness.dart';
import '../vehicles/vehicle_fakes.dart' hide offlineFailure;
import '../vehicles/vehicle_fixtures.dart';

void main() {
  setUpAll(() {
    registerBookingFallbacks();
    registerVehicleFallbacks();
  });

  late BookingHarness harness;

  void showBookings(List<Map<String, dynamic>> items) => when(() => harness.repository.list(
        role: any(named: 'role'),
        statuses: any(named: 'statuses'),
        page: any(named: 'page'),
        pageSize: any(named: 'pageSize'),
      )).thenAnswer((_) async => Success(BookingPage.fromJson(bookingPageJson(items))));

  Map<String, dynamic> request() => bookingSummaryJson(
        id: 'b7',
        status: 'PENDING_OWNER',
        role: 'OWNER',
        counterpart: 'Afiavi',
        ownerPayoutAmount: 63000,
        deadlineAt: bookingNow.add(const Duration(hours: 1, minutes: 52)).toIso8601String(),
      );

  setUp(() {
    final vehicles = MockVehicleRepository();
    when(vehicles.fetchMine).thenAnswer((_) async => Success([VehicleSummary.fromJson(summaryJson(status: 'PUBLISHED'))]));
    harness = BookingHarness()
      ..user = AppUser.fromJson(userJson(firstName: 'Sènan', roles: const ['DRIVER', 'OWNER'], kycStatus: 'VERIFIED'))
      ..extraOverrides = [
        vehicleRepositoryProvider.overrideWithValue(vehicles),
        vehicleLocalStoreProvider.overrideWithValue(InMemoryVehicleLocalStore()),
      ];
  });

  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const OwnerDashboardScreen(),
        signedIn: true,
        overrides: harness.overrides,
        stubs: [AppRoutes.earnings, AppRoutes.vehicles, AppRoutes.booking('b7')],
      );

  testWidgets('greets the owner and shows the request to answer', (tester) async {
    showBookings([request()]);
    await pump(tester);

    expect(find.text('Bonjour Sènan'), findsOneWidget);
    expect(find.text('Demande à traiter'), findsOneWidget);
    expect(find.text('1 nouvelle'), findsOneWidget);
    expect(find.text(formatFcfa(63000)), findsOneWidget);
    expect(find.textContaining('1\u00a0h 52 restantes'), findsOneWidget);
  });

  testWidgets('under an hour, counts whole minutes: the card does not tick', (tester) async {
    showBookings([
      {...request(), 'deadlineAt': bookingNow.add(const Duration(minutes: 40, seconds: 20)).toIso8601String()},
    ]);
    await pump(tester);

    expect(find.textContaining('40\u00a0min restantes'), findsOneWidget);
  });

  testWidgets('without a request, the section is absent', (tester) async {
    showBookings([]);
    await pump(tester);

    expect(find.text('Demande à traiter'), findsNothing);
    expect(find.text(formatFcfa(0)), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Mes véhicules'), 200, scrollable: find.byType(Scrollable).first);
  });

  testWidgets('accepts a request once confirmed', (tester) async {
    showBookings([request()]);
    when(() => harness.repository.accept('b7', message: any(named: 'message')))
        .thenAnswer((_) async => Success(Booking.fromJson(bookingJson(id: 'b7'))));
    await pump(tester);

    await tapVisible(tester, find.widgetWithText(FilledButton, 'Accepter'));
    verifyNever(() => harness.repository.accept(any(), message: any(named: 'message')));
    await tester.tap(find.byType(FilledButton).last);
    await tester.pumpAndSettle();

    verify(() => harness.repository.accept('b7', message: any(named: 'message'))).called(1);
    expect(find.text('Demande acceptée.'), findsOneWidget);
  });

  testWidgets('offline, says so and offers to retry', (tester) async {
    when(() => harness.repository.list(
          role: any(named: 'role'),
          statuses: any(named: 'statuses'),
          page: any(named: 'page'),
          pageSize: any(named: 'pageSize'),
        )).thenAnswer((_) async => const Failure(offlineFailure));
    await pump(tester);

    expect(find.text('Réessayer'), findsOneWidget);
  });
}
