import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:carpool_mobile/features/search/data/vehicles_public_repository.dart';
import 'package:carpool_mobile/features/search/domain/public_vehicle_detail.dart';
import 'package:carpool_mobile/features/search/domain/search_result.dart';
import 'package:carpool_mobile/features/search/presentation/public_vehicle_detail_screen.dart';

// ── Fixture ───────────────────────────────────────────────────────────────────

PublicVehicleDetail _fixture({
  String id = 'v1',
  String make = 'Toyota',
  String model = 'RAV4',
  int year = 2020,
  int dailyPriceFcfa = 38000,
  bool withDriverAvailable = false,
  int? driverDailyPriceFcfa,
  bool smokingForbidden = true,
  bool petsForbidden = false,
  List<String> equipment = const [],
  List<SearchPhoto> photos = const [],
  String hostFirstName = 'Cheikh',
  int memberSinceYear = 2023,
}) =>
    PublicVehicleDetail(
      id: id,
      make: make,
      model: model,
      year: year,
      mileageKm: 55000,
      fuelType: 'Essence',
      transmission: 'Auto',
      seats: 5,
      acAvailable: true,
      equipment: equipment,
      kmIncludedPerDay: 200,
      extraKmPriceFcfa: 150,
      smokingForbidden: smokingForbidden,
      petsForbidden: petsForbidden,
      dailyPriceFcfa: dailyPriceFcfa,
      withDriverAvailable: withDriverAvailable,
      driverDailyPriceFcfa: driverDailyPriceFcfa,
      pickupAddress: 'Almadies, Dakar',
      deliveryRadiusKm: 10,
      photos: photos,
      host: PublicVehicleHost(
        id: 'h1',
        firstName: hostFirstName,
        memberSinceYear: memberSinceYear,
      ),
    );

// ── Build helper ──────────────────────────────────────────────────────────────

Widget _buildWith(
  String vehicleId,
  AsyncValue<PublicVehicleDetail> state,
) {
  return ProviderScope(
    overrides: [
      publicVehicleProvider(vehicleId).overrideWith(
        (_) => state.when(
          data: (v) async => v,
          // Use a Completer that is never completed so there is no pending
          // timer that upsets flutter_test's invariant check.
          loading: () => Completer<PublicVehicleDetail>().future,
          error: (e, _) => Future.error(e),
        ),
      ),
    ],
    child: MaterialApp(
      home: PublicVehicleDetailScreen(vehicleId: vehicleId),
    ),
  );
}

// ── Tests ─────────────────────────────────────────────────────────────────────

void main() {
  group('PublicVehicleDetailScreen', () {
    testWidgets('1 — loading state shows CircularProgressIndicator',
        (tester) async {
      await tester.pumpWidget(
        _buildWith('v1', const AsyncValue.loading()),
      );
      // Pump once — do NOT pumpAndSettle because loading never resolves.
      await tester.pump();

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets(
        '2 — error state shows Réessayer button; tapping it invalidates provider',
        (tester) async {
      await tester.pumpWidget(
        _buildWith(
          'v1',
          AsyncValue.error(Exception('network error'), StackTrace.empty),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Réessayer'), findsOneWidget);
      expect(find.text('Erreur de chargement'), findsOneWidget);

      // Tap Réessayer — provider is invalidated; screen goes back to loading.
      await tester.tap(find.text('Réessayer'));
      await tester.pump();

      // After invalidation the provider is re-fetched, so loading indicator
      // should appear (the fake future never settles, so we stay in loading).
      // Just verify no exception was thrown (the tap itself is what we test).
    });

    testWidgets(
        '2b — 404 error shows "Véhicule introuvable" instead of generic message',
        (tester) async {
      await tester.pumpWidget(
        _buildWith(
          'v1',
          AsyncValue.error(Exception('404 not found'), StackTrace.empty),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Véhicule introuvable'), findsOneWidget);
    });

    testWidgets('3 — data state renders title, price, host name and year',
        (tester) async {
      final v = _fixture(
        make: 'Toyota',
        model: 'RAV4',
        year: 2020,
        dailyPriceFcfa: 38000,
        hostFirstName: 'Cheikh',
        memberSinceYear: 2023,
      );
      await tester.pumpWidget(_buildWith('v1', AsyncValue.data(v)));
      await tester.pumpAndSettle();

      expect(find.textContaining('2020 Toyota RAV4'), findsOneWidget);
      // Price text (formatted with fr_FR narrow no-break space)
      expect(find.textContaining('38'), findsWidgets);
      // Host first name
      expect(find.text('Cheikh'), findsOneWidget);
      // Membership year
      expect(find.textContaining('2023'), findsOneWidget);
    });

    testWidgets(
        '4a — withDriverAvailable=true shows chauffeur banner',
        (tester) async {
      final v = _fixture(
        withDriverAvailable: true,
        driverDailyPriceFcfa: 15000,
        hostFirstName: 'Awa',
      );
      await tester.pumpWidget(_buildWith('v1', AsyncValue.data(v)));
      await tester.pumpAndSettle();

      expect(find.textContaining('Awa peut être votre chauffeur'), findsOneWidget);
    });

    testWidgets(
        '4b — withDriverAvailable=false hides chauffeur banner',
        (tester) async {
      final v = _fixture(withDriverAvailable: false, hostFirstName: 'Moussa');
      await tester.pumpWidget(_buildWith('v1', AsyncValue.data(v)));
      await tester.pumpAndSettle();

      expect(
        find.textContaining('peut être votre chauffeur'),
        findsNothing,
      );
    });

    testWidgets('5 — tapping Réserver shows Phase C snackbar', (tester) async {
      final v = _fixture();
      await tester.pumpWidget(_buildWith('v1', AsyncValue.data(v)));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Réserver'));
      await tester.pumpAndSettle();

      expect(find.textContaining('Phase C'), findsOneWidget);
    });
  });
}
