import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/home/presentation/tabs/my_listings_screen.dart';
import 'package:carpool_mobile/features/listing/data/listing_repository.dart';
import 'package:carpool_mobile/features/listing/domain/vehicle_summary.dart';
import 'package:carpool_mobile/features/listing/presentation/widgets/vehicle_card.dart';
import 'package:carpool_mobile/features/realtime/realtime_client.dart';
import 'package:carpool_mobile/features/realtime/realtime_provider.dart';
import 'package:carpool_mobile/shared/widgets/cp_car_illustration.dart';

class _MockRepo extends Mock implements ListingRepository {}

VehicleSummary _vehicle({required String id, required String status, String? rejectReason}) => VehicleSummary(
  id: id, make: 'Toyota', model: 'RAV4', year: 2018,
  dailyPriceFcfa: 25000, pickupAddress: 'Plateau',
  seats: 5, transmission: 'auto', fuelType: 'essence',
  status: status, rejectReason: rejectReason, photos: const [],
  createdAt: DateTime.utc(2026, 5, 25),
);

void main() {
  testWidgets('empty state shows "+ Ajouter une voiture" CTA', (tester) async {
    final repo = _MockRepo();
    when(() => repo.getMyVehicles()).thenAnswer((_) async => <VehicleSummary>[]);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [listingRepositoryProvider.overrideWithValue(repo)],
        child: const MaterialApp(home: MyListingsScreen()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('+ Ajouter une voiture'), findsOneWidget);
    expect(find.byType(VehicleCard), findsNothing);
  });

  testWidgets('renders 3 cards with different status badges', (tester) async {
    final repo = _MockRepo();
    when(() => repo.getMyVehicles()).thenAnswer(
      (_) async => [
        _vehicle(id: 'v1', status: 'approved'),
        _vehicle(id: 'v2', status: 'pending'),
        _vehicle(id: 'v3', status: 'rejected', rejectReason: 'Photos floues'),
      ],
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [listingRepositoryProvider.overrideWithValue(repo)],
        child: const MaterialApp(home: MyListingsScreen()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Publiée'), findsOneWidget);
    expect(find.text('En attente'), findsOneWidget);
    // The rejected card may be offscreen in the test viewport — search all stages.
    expect(find.text('Refusée', skipOffstage: false), findsOneWidget);
    expect(find.textContaining('Photos floues', skipOffstage: false), findsOneWidget);
    // New illustration layout: CpCarIllustration replaces photos.
    expect(find.byType(CpCarIllustration, skipOffstage: false), findsNWidgets(3));
    // No Image.network in Mes annonces cards.
    expect(find.byType(Image, skipOffstage: false), findsNothing);
  });

  testWidgets('shows snackbar and refreshes when vehicle.statusChanged received', (tester) async {
    final repo = _MockRepo();
    final controller = StreamController<RealtimeEvent>.broadcast();
    when(() => repo.getMyVehicles()).thenAnswer(
      (_) async => [
        _vehicle(id: 'v1', status: 'pending'),
      ],
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          listingRepositoryProvider.overrideWithValue(repo),
          realtimeEventsProvider.overrideWith((_) => controller.stream),
        ],
        child: const MaterialApp(home: MyListingsScreen()),
      ),
    );
    await tester.pumpAndSettle();

    controller.add(
      RealtimeEvent.vehicleStatusChanged(
        vehicleId: 'v1',
        status: 'approved',
        summary: '2018 RAV4',
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.textContaining('approuvée'), findsOneWidget);
    verify(() => repo.getMyVehicles()).called(greaterThan(1));

    await controller.close();
  });
}
