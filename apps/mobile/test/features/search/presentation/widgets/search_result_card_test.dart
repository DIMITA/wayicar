import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:carpool_mobile/features/search/domain/search_result.dart';
import 'package:carpool_mobile/features/search/presentation/widgets/search_result_card.dart';
import 'package:carpool_mobile/shared/widgets/cp_car_illustration.dart';
import 'package:carpool_mobile/shared/widgets/cp_rating.dart';

SearchResultItem _item({
  String id = 'v1',
  String make = 'Toyota',
  String model = 'Yaris',
  int year = 2021,
  int dailyPriceFcfa = 18500,
  bool withDriverAvailable = false,
  int deliveryRadiusKm = 0,
  List<SearchPhoto> photos = const [],
  String hostFirstName = 'Awa',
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
      deliveryRadiusKm: deliveryRadiusKm,
      photos: photos,
      host: SearchHost(id: 'h1', firstName: hostFirstName),
    );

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
  group('SearchResultCard (illustration layout)', () {
    testWidgets('1 — renders title with year/make/model', (tester) async {
      final item = _item(make: 'Renault', model: 'Logan', year: 2019);
      await tester.pumpWidget(_buildSimple(item));
      await tester.pumpAndSettle();

      expect(find.text('2019 Renault Logan'), findsOneWidget);
    });

    testWidgets('2 — renders host firstName', (tester) async {
      final item = _item(hostFirstName: 'Moussa');
      await tester.pumpWidget(_buildSimple(item));
      await tester.pumpAndSettle();

      // Sub-line includes host first name
      expect(find.textContaining('Moussa'), findsOneWidget);
    });

    testWidgets('3 — renders CpCarIllustration (no photo)', (tester) async {
      final item = _item(photos: const []);
      await tester.pumpWidget(_buildSimple(item));
      await tester.pumpAndSettle();

      expect(find.byType(CpCarIllustration), findsOneWidget);
      expect(find.byType(Image), findsNothing);
    });

    testWidgets('4 — shows "Chauffeur" pill when withDriverAvailable=true',
        (tester) async {
      await tester.pumpWidget(_buildSimple(_item(withDriverAvailable: false)));
      await tester.pumpAndSettle();
      expect(find.text('Chauffeur'), findsNothing);

      await tester.pumpWidget(_buildSimple(_item(withDriverAvailable: true)));
      await tester.pumpAndSettle();
      expect(find.text('Chauffeur'), findsOneWidget);
    });

    testWidgets('5 — shows "Livraison" pill when deliveryRadiusKm > 0',
        (tester) async {
      await tester.pumpWidget(_buildSimple(_item(deliveryRadiusKm: 0)));
      await tester.pumpAndSettle();
      expect(find.text('Livraison'), findsNothing);

      await tester.pumpWidget(_buildSimple(_item(deliveryRadiusKm: 5)));
      await tester.pumpAndSettle();
      expect(find.text('Livraison'), findsOneWidget);
    });

    testWidgets('6 — shows CpRating in Nouveau badge mode (no rating data)',
        (tester) async {
      final item = _item();
      await tester.pumpWidget(_buildSimple(item));
      await tester.pumpAndSettle();

      expect(find.byType(CpRating), findsOneWidget);
      expect(find.text('Nouveau'), findsOneWidget);
    });

    testWidgets('7 — renders price in mono format', (tester) async {
      final item = _item(dailyPriceFcfa: 18500);
      await tester.pumpWidget(_buildSimple(item));
      await tester.pumpAndSettle();

      // The price text (18 500 or 18,500 depending on locale, plus ' F')
      expect(find.textContaining('F'), findsWidgets);
      expect(find.textContaining('jour'), findsOneWidget);
    });
  });
}
