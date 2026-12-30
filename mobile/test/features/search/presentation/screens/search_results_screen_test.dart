import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/search/data/search_local_store.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/features/search/presentation/compare_controller.dart';
import 'package:wayicar/features/search/presentation/results_view.dart';
import 'package:wayicar/features/search/presentation/search_results_controller.dart';
import 'package:wayicar/features/search/presentation/screens/search_results_screen.dart';
import 'package:wayicar/features/search/presentation/widgets/filters_sheet.dart';
import 'package:wayicar/shared/widgets/feedback.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';
import '../../../bookings/booking_screen_harness.dart' show tapVisible;
import '../../search_fakes.dart';
import '../../search_fixtures.dart';
import '../../search_screen_harness.dart';

void main() {
  setUpAll(() {
    registerSearchFallbacks();
    registerFallbacks();
  });

  late SearchHarness harness;

  setUp(() => harness = SearchHarness());

  const criteria = SearchCriteria(city: 'Cotonou');

  Future<void> pump(WidgetTester tester, {bool signedIn = true, SearchCriteria search = criteria}) async {
    await harness.pump(
      tester,
      const SearchResultsScreen(),
      signedIn: signedIn,
      stubs: [AppRoutes.catalogVehiclePattern, AppRoutes.compare, AppRoutes.login, AppRoutes.registerPhone],
    );
    final container = ProviderScope.containerOf(tester.element(find.byType(SearchResultsScreen)));
    await container.read(searchResultsProvider.notifier).search(search);
    await tester.pumpAndSettle();
  }

  testWidgets('shows the cards with price, total for the period, rating and badges', (tester) async {
    harness.answerSearch(pageJson(total: 1, results: [
      resultJson(period: {'days': 3, 'totalAmount': 94500, 'includedKm': 600}, badges: ['NEW', 'PROMOTION']),
    ]));
    await pump(tester);

    expect(find.text('1 véhicule disponible'), findsOneWidget);
    expect(find.text('Toyota Corolla · 2019'), findsOneWidget);
    expect(find.text('${formatFcfa(94500)} au total'), findsOneWidget);
    expect(find.text('4,6 (9)'), findsOneWidget);
    expect(find.text('Climatisée'), findsNWidgets(2), reason: 'the quick filter and the card');
    expect(find.text('Propriétaire vérifié'), findsOneWidget);
    expect(find.text('Nouveau'), findsOneWidget);
    expect(find.text('Promotion'), findsOneWidget);
    expect(find.text('Fidjrossè, Cotonou · 1,4 km'), findsOneWidget);
  });

  testWidgets('tapping a card opens the vehicle sheet', (tester) async {
    harness.answerSearch(threeResults());
    await pump(tester);

    await tester.tap(find.text('Toyota Corolla · 2019'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.catalogVehiclePattern)), findsOneWidget);
  });

  testWidgets('scrolling to the end loads the next page', (tester) async {
    harness
      ..answerSearch(threeResults(total: 4, pageSize: 3))
      ..answerSearch(pageJson(page: 2, pageSize: 3, total: 4, results: [resultJson(id: 'v4', brand: 'Peugeot', model: '208')]),
          pageNumber: 2);
    await pump(tester);

    await tester.fling(find.byType(ListView), const Offset(0, -2000), 3000);
    await tester.pumpAndSettle();

    verify(() => harness.repository.search(any(), page: 2, pageSize: any(named: 'pageSize'))).called(1);
  });

  testWidgets('an empty search proposes wider results and resets the filters', (tester) async {
    harness.answerSearch(pageJson(
      results: [],
      alternatives: {'reason': 'WIDER_AREA', 'radiusKm': 100, 'results': [resultJson(id: 'far', model: 'Yaris')]},
    ));
    await pump(tester, search: criteria.withFilters(const SearchFilters(categories: {'SUV'})));

    expect(find.text('Aucun véhicule disponible'), findsOneWidget);
    expect(find.text('Plus loin, jusqu’à 100 km'), findsOneWidget);
    expect(find.text('Toyota Yaris · 2019'), findsOneWidget);

    await tester.tap(find.text('Réinitialiser les filtres'));
    await tester.pumpAndSettle();
    expect(harness.lastSearch().filters.isEmpty, isTrue);
  });

  testWidgets('a refused search shows the API message and a retry', (tester) async {
    when(() => harness.repository.search(any(), page: any(named: 'page'), pageSize: any(named: 'pageSize')))
        .thenAnswer((_) async => Failure(apiError('PERIOD_IN_PAST', 'La date de début est déjà passée.')));
    await pump(tester);

    expect(find.text('La date de début est déjà passée.'), findsOneWidget);
    expect(find.text('Réessayer'), findsOneWidget);
  });

  testWidgets('offline, the last results are shown with their date', (tester) async {
    harness.store.lastSearch = CachedSearch(
      criteria: criteria,
      results: [VehicleResult.fromJson(resultJson())],
      total: 1,
      savedAt: DateTime(2026, 10, 20, 10, 15),
    );
    when(() => harness.repository.search(any(), page: any(named: 'page'), pageSize: any(named: 'pageSize')))
        .thenAnswer((_) async => const Failure(offline));
    await pump(tester);

    expect(find.text('Hors ligne : résultats de votre dernière recherche, du 20 oct. 2026 à 10h15.'), findsOneWidget);
    expect(find.text('Toyota Corolla · 2019'), findsOneWidget);
  });

  testWidgets('the filters show the counts and apply the choice', (tester) async {
    harness.answerSearch(threeResults());
    when(() => harness.repository.facets(any()))
        .thenAnswer((_) async => Success(SearchFacets.fromJson(facetsJson())));
    await pump(tester);

    await tester.tap(find.byTooltip('Filtres'));
    await tester.pumpAndSettle();
    final sheetList = find.descendant(of: find.byType(FiltersSheet), matching: find.byType(Scrollable)).first;
    await tester.scrollUntilVisible(find.text('SUV (2)'), 100, scrollable: sheetList);
    await tester.scrollUntilVisible(find.text('Diesel (1)'), 100, scrollable: sheetList);
    await tester.scrollUntilVisible(find.text('SUV (2)'), -100, scrollable: sheetList);

    await tester.tap(find.text('SUV (2)'));
    await tester.pump(const Duration(milliseconds: 500));
    await tester.tap(find.text('Afficher les résultats'));
    await tester.pumpAndSettle();

    expect(harness.lastSearch().filters.categories, {'SUV'});
    expect(find.byTooltip('Filtres, 1 actif'), findsOneWidget);
  });

  testWidgets('the filters refuse a minimum price above the maximum', (tester) async {
    harness.answerSearch(threeResults());
    await pump(tester);

    await tester.tap(find.byTooltip('Filtres'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).at(0), '50000');
    await tester.enterText(find.byType(TextField).at(1), '10000');
    await tester.tap(find.text('Afficher les résultats'));
    await tester.pumpAndSettle();

    expect(find.text('Le prix minimum doit être inférieur ou égal au prix maximum.'), findsOneWidget);
  });

  testWidgets('the sort applies to the filtered results; distance needs a position', (tester) async {
    harness.answerSearch(threeResults());
    await pump(tester);

    await tester.tap(find.text('Pertinence'));
    await tester.pumpAndSettle();
    expect(find.text('Utilisez « Autour de moi » pour trier par distance.'), findsOneWidget);
    await tester.tap(find.text('Prix croissant'));
    await tester.pumpAndSettle();

    expect(harness.lastSearch().sort, SearchSort.priceAsc);
  });

  testWidgets('a visitor tapping the heart is asked to sign in', (tester) async {
    harness.answerSearch(threeResults());
    await pump(tester, signedIn: false);

    await tester.tap(find.bySemanticsLabel('Ajouter aux favoris').first);
    await tester.pumpAndSettle();

    expect(find.text('Connectez-vous'), findsOneWidget);
    verifyNever(() => harness.repository.addFavorite(any()));
  });

  testWidgets('a signed-in user adds a favourite', (tester) async {
    harness.answerSearch(threeResults());
    await pump(tester);

    await tester.tap(find.bySemanticsLabel('Ajouter aux favoris').first);
    await tester.pumpAndSettle();

    verify(() => harness.repository.addFavorite('v1')).called(1);
    expect(find.text('Ajouté à vos favoris.'), findsOneWidget);
    expect(find.bySemanticsLabel('Retirer des favoris'), findsOneWidget);
  });

  testWidgets('two vehicles waiting to be compared open the comparator', (tester) async {
    harness.answerSearch(threeResults());
    await pump(tester);
    ProviderScope.containerOf(tester.element(find.byType(SearchResultsScreen))).read(compareProvider.notifier)
      ..toggle('v1')
      ..toggle('v2');
    await tester.pumpAndSettle();

    expect(find.text('2 véhicules à comparer'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Comparer'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.compare)), findsOneWidget);
  });

  testWidgets('a quick filter applies at once and is counted', (tester) async {
    harness.answerSearch(threeResults());
    await pump(tester);

    await tester.tap(find.text('Automatique').first);
    await tester.pumpAndSettle();

    expect(harness.lastSearch().filters.transmissions, {'AUTOMATIC'});
    expect(find.byTooltip('Filtres, 1 actif'), findsOneWidget);
  });

  testWidgets('« Avec chauffeur » is not offered yet', (tester) async {
    harness.answerSearch(threeResults());
    await pump(tester);

    await tapVisible(tester, find.text('Avec chauffeur'));

    expect(find.text(comingSoonMessage), findsOneWidget);
  });

  testWidgets('the header sums up the place and the dates', (tester) async {
    harness.answerSearch(threeResults());
    await pump(
      tester,
      search: const SearchCriteria(city: 'Cotonou, Bénin').withPeriod(
        DateTime(2026, 10, 24, 9),
        DateTime(2026, 10, 24, 9).add(const Duration(days: 3)),
      ),
    );

    expect(find.text('Cotonou, Bénin'), findsOneWidget);
    expect(find.text('Sam. 24 – mar. 27 oct. · 3 jours'), findsOneWidget);
  });

  testWidgets('a signed-in user saves the search under a name', (tester) async {
    harness.answerSearch(threeResults());
    when(() => harness.repository.saveSearch('Cotonou', criteria))
        .thenAnswer((_) async => Success(SavedSearch(id: 's1', name: 'Cotonou', criteria: criteria, createdAt: null)));
    await pump(tester);

    await tester.tap(find.byTooltip('Filtres'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Enregistrer cette recherche'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Enregistrer'));
    await tester.pumpAndSettle();

    expect(find.text('Recherche enregistrée.'), findsOneWidget);
  });

  group('map', () {
    testWidgets('shows price markers; a marker opens the vehicle card', (tester) async {
      harness.answerSearch(threeResults());
      when(() => harness.repository.mapPoints(any())).thenAnswer((_) async => Success(MapPoints.fromJson(const {
            'total': 3,
            'truncated': false,
            'points': [
              {'id': 'v2', 'latitude': 6.37, 'longitude': 2.42, 'dailyPrice': 20000},
              {'id': 'v1', 'latitude': 6.35, 'longitude': 2.38, 'dailyPrice': 35000},
            ],
          })));
      await pump(tester);

      await tester.tap(find.text('Carte'));
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();

      expect(find.text('© contributeurs OpenStreetMap'), findsOneWidget);
      expect(find.bySemanticsLabel('Véhicule à ${formatFcfa(20000)} par jour'), findsOneWidget);

      await tester.tap(find.bySemanticsLabel('Véhicule à ${formatFcfa(20000)} par jour'));
      await tester.pumpAndSettle();
      expect(find.text('Kia Rio · 2019'), findsOneWidget);
      await tester.pump(const Duration(seconds: 1));
    });

    testWidgets('« Rechercher dans cette zone » brings the list to the area of the map', (tester) async {
      harness.answerSearch(threeResults());
      await pump(tester);
      await tester.tap(find.text('Carte'));
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Rechercher dans cette zone'));
      await tester.pumpAndSettle();

      expect(harness.lastSearch().bounds, isNotNull);
      await tester.pump(const Duration(seconds: 1));
    });

    testWidgets('the chosen view is kept for the next search', (tester) async {
      harness.answerSearch(threeResults());
      await pump(tester);
      await tester.tap(find.text('Carte'));
      await tester.pump(const Duration(seconds: 1));

      final container = ProviderScope.containerOf(tester.element(find.byType(SearchResultsScreen)));
      expect(container.read(resultsViewProvider), ResultsView.map);
      await tester.pump(const Duration(seconds: 1));
    });

    testWidgets('a truncated answer invites to zoom', (tester) async {
      harness.answerSearch(threeResults());
      when(() => harness.repository.mapPoints(any())).thenAnswer((_) async => Success(MapPoints.fromJson(const {
            'total': 600,
            'truncated': true,
            'points': [
              {'id': 'v1', 'latitude': 6.35, 'longitude': 2.38, 'dailyPrice': 35000},
            ],
          })));
      await pump(tester);

      await tester.tap(find.text('Carte'));
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();

      expect(find.textContaining('Zoomez pour voir les autres'), findsOneWidget);
      await tester.pump(const Duration(seconds: 1));
    });

    testWidgets('without any place to show, the map explains why', (tester) async {
      harness.answerSearch(pageJson(results: []));
      await pump(tester);

      await tester.tap(find.text('Carte'));
      await tester.pumpAndSettle();

      expect(find.textContaining('Aucun véhicule à situer sur la carte'), findsOneWidget);
    });
  });
}
