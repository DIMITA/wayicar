import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/home/presentation/tabs/my_listings_screen.dart';
import 'package:carpool_mobile/features/listing/data/listing_repository.dart';
import 'package:carpool_mobile/features/listing/domain/vehicle_summary.dart';

class _MockRepo extends Mock implements ListingRepository {}

VehicleSummary _vehicle({required String id, required String status, String? rejectReason}) => VehicleSummary(
  id: id, make: 'Toyota', model: 'RAV4', year: 2018,
  dailyPriceFcfa: 25000, pickupAddress: 'Plateau',
  seats: 5, transmission: 'auto', fuelType: 'essence',
  status: status, rejectReason: rejectReason, thumbnailUrl: null,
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
    expect(find.byType(Card), findsNothing);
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
    expect(find.text('Refusée'), findsOneWidget);
    expect(find.textContaining('Photos floues'), findsOneWidget);
  });
}
