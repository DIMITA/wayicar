import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/bookings/domain/booking_delivery.dart';
import 'package:wayicar/features/bookings/presentation/screens/delivery_place_screen.dart';
import 'package:wayicar/features/search/data/search_providers.dart';
import 'package:wayicar/features/vehicles/data/vehicle_location_service.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/shared/models/geo_point.dart';

import '../../../../helpers/pump_app.dart';

class _FixedPosition implements VehicleLocationService {
  const _FixedPosition(this.position);

  final (double, double) position;

  @override
  Future<(double, double)> currentPosition() async => position;
}

void main() {
  const vehicle = GeoPoint(6.35, 2.38);
  const offer = DeliveryOffer(radiusKm: 5, baseFee: 2000, feePerKm: 300);

  Future<List<DeliveryRequest?>> open(WidgetTester tester, {(double, double) phone = (6.36, 2.38)}) async {
    final results = <DeliveryRequest?>[];
    await pumpScreen(
      tester,
      Builder(
        builder: (context) => TextButton(
          onPressed: () async => results.add(await Navigator.of(context).push<DeliveryRequest>(
            MaterialPageRoute(builder: (_) => const DeliveryPlaceScreen(offer: offer, vehicle: vehicle)),
          )),
          child: const Text('Ouvrir'),
        ),
      ),
      signedIn: true,
      overrides: [
        searchPositionServiceProvider.overrideWithValue(_FixedPosition(phone)),
      ],
    );
    await tester.tap(find.text('Ouvrir'));
    await tester.pumpAndSettle();
    return results;
  }

  test('bills started kilometres', () {
    expect(deliveryDistanceKm(vehicle, vehicle), 0);
    expect(deliveryDistanceKm(vehicle, const GeoPoint(6.36, 2.38)), 2);
  });

  testWidgets('returns the kind, the address and the position of the phone', (tester) async {
    final results = await open(tester);
    await tester.tap(find.text('Aéroport'));
    await tester.enterText(find.byType(TextField), 'Hall B');
    await tester.tap(find.text('Utiliser ma position'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Distance : 2 km'), findsOneWidget);
    await tester.tap(find.text('Valider ce lieu'));
    await tester.pumpAndSettle();
    expect(results.single,
        const DeliveryRequest(kind: DeliveryPlace.airport, address: 'Hall B', position: GeoPoint(6.36, 2.38)));
  });

  testWidgets('moving the map moves the place', (tester) async {
    final results = await open(tester);
    await tester.enterText(find.byType(TextField), 'Portail bleu');
    await tester.drag(find.byType(FlutterMap), const Offset(0, 80));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Valider ce lieu'));
    await tester.pumpAndSettle();
    expect(results.single!.position.latitude, greaterThan(vehicle.latitude));
  });

  testWidgets('going back keeps the vehicle where it is', (tester) async {
    final results = await open(tester);
    await tester.tap(find.byTooltip('Retour'));
    await tester.pumpAndSettle();
    expect(results, [null]);
  });

  testWidgets('asks for an address', (tester) async {
    final results = await open(tester);
    await tester.tap(find.text('Valider ce lieu'));
    await tester.pumpAndSettle();
    expect(find.text('Indiquez l’adresse ou un repère.'), findsOneWidget);
    expect(results, isEmpty);
  });

  testWidgets('refuses a place out of the zone', (tester) async {
    await open(tester, phone: (6.5, 2.38));
    await tester.tap(find.text('Utiliser ma position'));
    await tester.pumpAndSettle();
    expect(find.text('Hors de la zone de livraison : 5 km au maximum.'), findsOneWidget);
    expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Valider ce lieu')).onPressed, isNull);
  });
}
