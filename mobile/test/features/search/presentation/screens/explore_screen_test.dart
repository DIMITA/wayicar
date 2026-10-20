import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/features/search/presentation/catalog_vehicle_controller.dart';
import 'package:wayicar/features/search/presentation/screens/explore_screen.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';
import '../../search_fakes.dart';
import '../../search_screen_harness.dart';

void main() {
  setUpAll(() {
    registerSearchFallbacks();
    registerFallbacks();
  });

  late SearchHarness harness;

  setUp(() => harness = SearchHarness());

  Future<void> pump(WidgetTester tester, {bool signedIn = true}) => harness.pump(
        tester,
        const ExploreScreen(),
        signedIn: signedIn,
        stubs: [AppRoutes.searchResults, AppRoutes.favorites],
      );

  Future<void> tapSearch(WidgetTester tester) async {
    await tester.tap(find.widgetWithText(FilledButton, 'Rechercher'));
    await tester.pumpAndSettle();
  }

  testWidgets('a search needs a place', (tester) async {
    await pump(tester, signedIn: false);

    await tapSearch(tester);

    expect(find.text('Indiquez une ville ou utilisez votre position pour lancer la recherche.'), findsOneWidget);
    verifyNever(() => harness.repository.search(any(), page: any(named: 'page'), pageSize: any(named: 'pageSize')));
  });

  testWidgets('a city search opens the results', (tester) async {
    await pump(tester, signedIn: false);

    await tester.enterText(find.byType(TextField).first, 'Cotonou');
    await tapSearch(tester);

    expect(find.text(stubFor(AppRoutes.searchResults)), findsOneWidget);
    expect(harness.lastSearch(), const SearchCriteria(city: 'Cotonou'));
  });

  testWidgets('the signed-in user starts from the default city of the settings', (tester) async {
    await pump(tester);

    expect(find.text('Cotonou'), findsOneWidget);
    expect(find.text('Bonjour Awa'), findsOneWidget);
  });

  testWidgets('« Autour de moi » asks for consent first, then uses the position', (tester) async {
    await pump(tester, signedIn: false);

    await tester.tap(find.text('Autour de moi'));
    await tester.pumpAndSettle();
    expect(find.text('Utiliser votre position ?'), findsOneWidget);
    expect(harness.position.calls, 0);

    await tester.tap(find.text('Autoriser'));
    await tester.pumpAndSettle();
    expect(find.text('Autour de moi : position trouvée'), findsOneWidget);

    await tapSearch(tester);
    expect(harness.lastSearch().position, const GeoPoint(6.3654, 2.4183));
  });

  testWidgets('declining the location keeps the city search', (tester) async {
    await pump(tester, signedIn: false);

    await tester.tap(find.text('Autour de moi'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Annuler'));
    await tester.pumpAndSettle();

    expect(harness.position.calls, 0);
    expect(find.text('Autour de moi'), findsOneWidget);
  });

  testWidgets('the chosen dates are shown and searched', (tester) async {
    harness.pickedPeriod = RentalPeriod(DateTime.utc(2026, 11, 2, 8), DateTime.utc(2026, 11, 5, 8));
    await pump(tester, signedIn: false);

    await tester.tap(find.text('Ajouter des dates (facultatif)'));
    await tester.pumpAndSettle();
    expect(find.text('2 nov. 09h00 → 5 nov. 09h00'), findsOneWidget);

    await tester.enterText(find.byType(TextField).first, 'Cotonou');
    await tapSearch(tester);
    expect(harness.lastSearch().startAt, DateTime.utc(2026, 11, 2, 8));
  });

  testWidgets('a category searches that category in the chosen place', (tester) async {
    await pump(tester, signedIn: false);

    await tester.enterText(find.byType(TextField).first, 'Cotonou');
    await tester.tap(find.text('SUV'));
    await tester.pumpAndSettle();

    expect(harness.lastSearch().filters.categories, {'SUV'});
  });

  testWidgets('recent and saved searches can be replayed', (tester) async {
    when(() => harness.repository.history()).thenAnswer((_) async => Success([
          SearchHistoryEntry(id: 'h1', criteria: const SearchCriteria(city: 'Porto-Novo'), searchedAt: DateTime.utc(2026)),
        ]));
    when(() => harness.repository.savedSearches()).thenAnswer((_) async => Success([
          SavedSearch(
            id: 's1',
            name: 'SUV pas chers',
            criteria: const SearchCriteria(city: 'Cotonou', filters: SearchFilters(categories: {'SUV'})),
            createdAt: DateTime.utc(2026),
          ),
        ]));
    await pump(tester);

    expect(find.text('Recherches enregistrées'), findsOneWidget);
    expect(find.text('SUV pas chers'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Porto-Novo'), 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text('Porto-Novo'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Porto-Novo'));
    await tester.pumpAndSettle();

    expect(harness.lastSearch(), const SearchCriteria(city: 'Porto-Novo'));
  });

  testWidgets('a visitor has no history and nothing is asked', (tester) async {
    await pump(tester, signedIn: false);

    expect(find.text('Recherches récentes'), findsNothing);
    verifyNever(() => harness.repository.history());
  });
}
