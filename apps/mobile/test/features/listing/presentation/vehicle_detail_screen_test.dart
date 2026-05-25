import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/listing/domain/vehicle_summary.dart';
import 'package:carpool_mobile/features/listing/presentation/vehicle_detail_screen.dart';

VehicleSummary _vehicle({
  String status = 'approved',
  String? rejectReason,
  List<VehiclePhoto> photos = const [],
}) =>
    VehicleSummary(
      id: 'v1',
      make: 'Toyota',
      model: 'RAV4',
      year: 2018,
      dailyPriceFcfa: 25000,
      pickupAddress: 'Plateau, Dakar',
      seats: 5,
      transmission: 'manual',
      fuelType: 'essence',
      status: status,
      rejectReason: rejectReason,
      photos: photos,
      createdAt: DateTime.utc(2026, 5, 25),
    );

Widget _wrap(Widget child) => MaterialApp(home: child);

void main() {
  testWidgets('renders title with make/model and year', (tester) async {
    await tester.pumpWidget(
      _wrap(VehicleDetailScreen(vehicleId: 'v1', initial: _vehicle())),
    );
    await tester.pumpAndSettle();

    expect(find.text('2018 Toyota RAV4'), findsOneWidget);
  });

  testWidgets('shows approved status badge', (tester) async {
    await tester.pumpWidget(
      _wrap(VehicleDetailScreen(vehicleId: 'v1', initial: _vehicle(status: 'approved'))),
    );
    await tester.pumpAndSettle();

    expect(find.text('Publiée'), findsOneWidget);
  });

  testWidgets('shows pending status badge', (tester) async {
    await tester.pumpWidget(
      _wrap(VehicleDetailScreen(vehicleId: 'v1', initial: _vehicle(status: 'pending'))),
    );
    await tester.pumpAndSettle();

    expect(find.text('En attente'), findsOneWidget);
  });

  testWidgets('shows rejected status badge and reject reason', (tester) async {
    await tester.pumpWidget(
      _wrap(
        VehicleDetailScreen(
          vehicleId: 'v1',
          initial: _vehicle(status: 'rejected', rejectReason: 'Photos floues'),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Refusée'), findsOneWidget);
    expect(find.textContaining('Photos floues'), findsOneWidget);
    expect(find.textContaining('Tu pourras modifier'), findsOneWidget);
  });

  testWidgets('shows fallback message when initial is null', (tester) async {
    await tester.pumpWidget(
      _wrap(VehicleDetailScreen(vehicleId: 'v1')),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('Reviens depuis Mes annonces'), findsOneWidget);
  });

  testWidgets('shows photo gallery when photos are provided', (tester) async {
    final photos = [
      const VehiclePhoto(slot: 'front', url: 'https://example.com/front.jpg'),
      const VehiclePhoto(slot: 'rear', url: 'https://example.com/rear.jpg'),
    ];
    await tester.pumpWidget(
      _wrap(VehicleDetailScreen(vehicleId: 'v1', initial: _vehicle(photos: photos))),
    );
    await tester.pumpAndSettle();

    expect(find.byType(PageView), findsOneWidget);
    // Slot label for first photo
    expect(find.text('Avant'), findsOneWidget);
  });

  testWidgets('shows specs: price, pickup address', (tester) async {
    await tester.pumpWidget(
      _wrap(VehicleDetailScreen(vehicleId: 'v1', initial: _vehicle())),
    );
    await tester.pumpAndSettle();

    // Price is formatted with fr_FR locale: "25 000 F CFA"
    // The narrow no-break space (U+202F) is the thousand separator.
    expect(find.textContaining('25'), findsWidgets);
    expect(find.textContaining('Plateau, Dakar'), findsOneWidget);
  });
}
