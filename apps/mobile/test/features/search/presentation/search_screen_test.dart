import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:carpool_mobile/features/home/presentation/tabs/search_screen.dart';
import 'package:carpool_mobile/features/search/application/search_provider.dart';
import 'package:carpool_mobile/features/search/domain/search_result.dart';
import 'package:carpool_mobile/features/search/presentation/widgets/search_result_card.dart';

// ── Helpers ───────────────────────────────────────────────────────────────────

SearchResultItem _item({
  required String id,
  String make = 'Toyota',
  String model = 'Yaris',
  int year = 2021,
  int dailyPriceFcfa = 18500,
  String pickupAddress = 'Almadies',
  int seats = 5,
  String transmission = 'auto',
  String fuelType = 'essence',
  bool withDriverAvailable = false,
  List<SearchPhoto> photos = const [],
}) =>
    SearchResultItem(
      id: id,
      make: make,
      model: model,
      year: year,
      dailyPriceFcfa: dailyPriceFcfa,
      pickupAddress: pickupAddress,
      seats: seats,
      transmission: transmission,
      fuelType: fuelType,
      withDriverAvailable: withDriverAvailable,
      photos: photos,
      host: const SearchHost(id: 'h1', firstName: 'Awa'),
    );

Widget _buildScreen(AsyncValue<SearchResponse> resultsOverride) {
  return ProviderScope(
    overrides: [
      searchResultsProvider.overrideWith((_) async {
        return resultsOverride.when(
          data: (d) => Future.value(d),
          loading: () => Future.delayed(
            const Duration(days: 1),
            () => throw StateError('unreachable'),
          ),
          error: (e, _) => Future.error(e),
        );
      }),
    ],
    child: const MaterialApp(home: SearchScreen()),
  );
}

// ── Tests ─────────────────────────────────────────────────────────────────────

void main() {
  group('SearchScreen', () {
    testWidgets(
        '1 — empty data shows "Aucun véhicule" message and reset button',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          const AsyncValue.data(
            SearchResponse(items: [], page: 1, pageSize: 20, total: 0),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('Aucun véhicule'), findsOneWidget);
      expect(find.text('Réinitialiser les filtres'), findsOneWidget);
      expect(find.byType(SearchResultCard), findsNothing);
    });

    testWidgets(
        '2 — non-empty data renders one SearchResultCard per item, count in sort bar',
        (tester) async {
      final items = [
        _item(id: 'v1'),
        _item(id: 'v2', make: 'Renault', model: 'Logan', year: 2019),
      ];
      await tester.pumpWidget(
        _buildScreen(
          AsyncValue.data(
            SearchResponse(
              items: items,
              page: 1,
              pageSize: 20,
              total: items.length,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(SearchResultCard), findsNWidgets(2));
      // Sort bar shows the count.
      expect(find.textContaining('2 véhicule'), findsOneWidget);
    });

    testWidgets(
        '3 — tapping "Auto" chip toggles transmission=auto in searchFiltersProvider',
        (tester) async {
      late ProviderContainer container;

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            searchResultsProvider.overrideWith(
              (_) async => const SearchResponse(
                items: [],
                page: 1,
                pageSize: 20,
                total: 0,
              ),
            ),
          ],
          child: Builder(
            builder: (ctx) {
              container = ProviderScope.containerOf(ctx);
              return const MaterialApp(home: SearchScreen());
            },
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Initially transmission is null.
      expect(container.read(searchFiltersProvider).transmission, isNull);

      // Tap the "Auto" chip.
      await tester.tap(find.text('Auto'));
      await tester.pump();

      expect(container.read(searchFiltersProvider).transmission, 'auto');
    });

    testWidgets('4 — error state shows "Réessayer" button', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          AsyncValue.error(
            Exception('network error'),
            StackTrace.empty,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Réessayer'), findsOneWidget);
      expect(find.byType(SearchResultCard), findsNothing);
    });
  });
}
