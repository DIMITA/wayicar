import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:carpool_mobile/features/search/domain/search_result.dart';
import 'package:carpool_mobile/features/search/presentation/widgets/search_result_card.dart';

SearchResultItem _item({
  String id = 'v1',
  String make = 'Toyota',
  String model = 'Yaris',
  int year = 2021,
  int dailyPriceFcfa = 18500,
  bool withDriverAvailable = false,
  List<SearchPhoto> photos = const [],
}) =>
    SearchResultItem(
      id: id,
      make: make,
      model: model,
      year: year,
      dailyPriceFcfa: dailyPriceFcfa,
      pickupAddress: 'Almadies',
      seats: 5,
      transmission: 'auto',
      fuelType: 'essence',
      withDriverAvailable: withDriverAvailable,
      photos: photos,
      host: const SearchHost(id: 'h1', firstName: 'Awa'),
    );

// Standalone pump helper that doesn't need the router (for simpler tests).
Widget _buildSimple(SearchResultItem item) {
  return ProviderScope(
    child: MaterialApp(
      home: Scaffold(
        body: SearchResultCard(item: item),
      ),
    ),
  );
}

void main() {
  group('SearchResultCard', () {
    testWidgets('1 — renders title with year/make/model', (tester) async {
      final item = _item(make: 'Renault', model: 'Logan', year: 2019);
      await tester.pumpWidget(_buildSimple(item));
      await tester.pumpAndSettle();

      expect(find.text('2019 Renault Logan'), findsOneWidget);
    });

    testWidgets('2 — renders Image.network when photos has a front slot',
        (tester) async {
      final item = _item(
        photos: [
          const SearchPhoto(
              slot: 'front',
              url: 'https://example.com/car.jpg',
              orderIdx: 0,
            ),
        ],
      );
      await tester.pumpWidget(_buildSimple(item));
      await tester.pump(); // let widget tree build

      // Image.network should be in the tree (may not load in test env).
      expect(find.byType(Image), findsOneWidget);
    });

    testWidgets('3 — renders placeholder when no photos (no Image widget)',
        (tester) async {
      final item = _item(photos: const []);
      await tester.pumpWidget(_buildSimple(item));
      await tester.pumpAndSettle();

      // No Image widget — the _Placeholder renders an icon instead.
      expect(find.byType(Image), findsNothing);
      // The placeholder icon is visible.
      expect(find.byIcon(Icons.directions_car_outlined), findsOneWidget);
    });

    testWidgets(
        '4 — shows "Chauffeur dispo" pill only when withDriverAvailable=true',
        (tester) async {
      // Without driver.
      await tester.pumpWidget(
        _buildSimple(_item(withDriverAvailable: false)),
      );
      await tester.pumpAndSettle();
      expect(find.text('Chauffeur dispo'), findsNothing);

      // With driver.
      await tester.pumpWidget(
        _buildSimple(_item(withDriverAvailable: true)),
      );
      await tester.pumpAndSettle();
      expect(find.text('Chauffeur dispo'), findsOneWidget);
    });
  });
}
