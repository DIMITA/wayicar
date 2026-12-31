import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/theme/app_theme.dart';
import 'package:wayicar/core/utils/clock.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/presentation/booking_detail_controller.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_change_screen.dart';
import 'package:wayicar/features/contracts/data/contracts_providers.dart';
import 'package:wayicar/features/contracts/domain/contract_models.dart';
import 'package:wayicar/features/payments/data/payments_providers.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/search/data/search_local_store.dart';
import 'package:wayicar/features/search/data/search_providers.dart';
import 'package:wayicar/features/search/domain/catalog_vehicle.dart';
import 'package:wayicar/features/search/presentation/catalog_vehicle_controller.dart';
import 'package:wayicar/features/search/presentation/widgets/period_picker.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../helpers/pump_app.dart';
import '../contracts/contract_fakes.dart';
import '../messaging/messaging_fakes.dart';
import '../payments/payment_fakes.dart';
import '../payments/wallet_fakes.dart';
import '../search/search_fakes.dart';
import '../search/search_fixtures.dart';
import 'booking_fakes.dart';
import 'booking_fixtures.dart';

/// Everything a booking screen needs: the booking API, the offline store, a
/// verified user `u1`, the public sheet of `v1` and scripted pickers.
class BookingHarness {
  BookingHarness() {
    when(() => search.vehicle(any())).thenAnswer((_) async => Success(CatalogVehicle.fromJson(publicVehicleJson())));
    when(search.favoriteIds).thenAnswer((_) async => const Success(<String>{}));
    // The fake provider of the API has no payment window.
    when(() => payments.checkout(any())).thenAnswer((_) async => const Success(null));
    // A confirmed booking shows its contract (MFC-07): none by default.
    when(() => contracts.bookingContract(any())).thenAnswer(
      (_) async => const Failure(AppFailure(code: 'CONTRACT_NOT_AVAILABLE', message: 'Pas encore de contrat.')),
    );
  }

  final repository = MockBookingRepository();
  final store = InMemoryBookingLocalStore();
  final search = MockSearchRepository();
  final contracts = MockContractsRepository();
  MockPaymentsRepository payments = MockPaymentsRepository();
  final wallet = unavailableWallet();
  final messaging = MessagingFakes();
  AppUser user = verifiedUser();
  DateTime now = bookingNow;
  List<PaymentOperator> operators = PaymentOperator.fallback;

  /// UTC offset of the phone; the vehicle zone of the fixtures is UTC+1.
  Duration phoneOffset = const Duration(hours: 1);

  /// Screens of other modules shown from a booking (states of the vehicle…).
  List<Override> extraOverrides = const [];

  /// What the pickers « choose ».
  RentalPeriod? pickedPeriod;
  DateTime? pickedReturn;

  void showContract(Map<String, dynamic> json) => when(() => contracts.bookingContract(json['bookingId'] as String))
      .thenAnswer((_) async => Success(BookingContract.fromJson(json)));

  /// The calendar after the return and the price of the added days.
  void showExtension({DateTime? busyFrom, Map<String, dynamic>? quote}) {
    when(() => search.availability(any(), any())).thenAnswer((_) async => Success(PublicAvailability(
          bookable: true,
          unavailable: [if (busyFrom != null) Period(busyFrom, busyFrom.add(const Duration(days: 1)))],
        )));
    when(() => repository.quote(
          vehicleId: any(named: 'vehicleId'),
          startAt: any(named: 'startAt'),
          endAt: any(named: 'endAt'),
          options: any(named: 'options'),
        )).thenAnswer((_) async => Success(BookingQuote.fromJson(quote ?? bookingQuoteJson())));
  }

  void showBooking(Map<String, dynamic> json) =>
      when(() => repository.fetch(json['id'] as String)).thenAnswer((_) async => Success(Booking.fromJson(json)));

  List<Override> get overrides => [
        ...bookingOverrides(repository: repository, store: store, user: user, operators: operators, clock: () => now),
        phoneUtcOffsetProvider.overrideWithValue(phoneOffset),
        searchRepositoryProvider.overrideWithValue(search),
        searchLocalStoreProvider.overrideWithValue(MemorySearchLocalStore()),
        contractsRepositoryProvider.overrideWithValue(contracts),
        paymentsRepositoryProvider.overrideWithValue(payments),
        wallet.override,
        ...messaging.overrides,
        contractsLocalStoreProvider.overrideWithValue(InMemoryOfflineCopyStore()),
        periodPickerProvider.overrideWithValue((context, {initial}) async => pickedPeriod),
        returnPickerProvider.overrideWithValue(
          (context, {required current, required now, required timezone}) async => pickedReturn,
        ),
        bookingPollIntervalProvider.overrideWithValue(const Duration(seconds: 5)),
        ...extraOverrides,
      ];

  Future<GoRouter> pump(
    WidgetTester tester,
    Widget screen, {
    List<String> stubs = const [],
    bool online = true,
    bool settle = true,
  }) async {
    // Steps go back to the booking detail when nothing is under them.
    stubs = {...stubs, AppRoutes.bookingPattern}.toList();
    if (settle) return pumpScreen(tester, screen, signedIn: true, online: online, stubs: stubs, overrides: overrides);
    // Screens with an indeterminate progress bar never settle.
    usePhoneSurface(tester);
    final router = GoRouter(initialLocation: '/', routes: [
      GoRoute(path: '/', builder: (_, _) => screen),
      for (final path in stubs) GoRoute(path: path, builder: (_, _) => Scaffold(body: Text(stubFor(path)))),
    ]);
    await tester.pumpWidget(ProviderScope(
      retry: (_, _) => null,
      overrides: [...baseOverrides(signedIn: true, online: online), ...overrides],
      child: MaterialApp.router(
        theme: AppTheme.light(),
        locale: const Locale('fr', 'FR'),
        supportedLocales: const [Locale('fr', 'FR')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        routerConfig: router,
      ),
    ));
    for (var i = 0; i < 5; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    return router;
  }
}

/// Scrolls the first scrollable until [finder] is built, then taps it.
Future<void> tapVisible(WidgetTester tester, Finder finder) async {
  if (finder.evaluate().isEmpty) {
    await tester.scrollUntilVisible(finder, 200, scrollable: find.byType(Scrollable).first);
  }
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

/// Builds [finder] by scrolling the first scrollable.
Future<void> scrollTo(WidgetTester tester, Finder finder) async {
  if (finder.evaluate().isEmpty) {
    await tester.scrollUntilVisible(finder, 200, scrollable: find.byType(Scrollable).first);
  }
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
}
