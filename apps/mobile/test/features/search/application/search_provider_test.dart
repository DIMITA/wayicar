import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/search/application/search_provider.dart';
import 'package:carpool_mobile/features/search/data/search_repository.dart';
import 'package:carpool_mobile/features/search/domain/search_filters.dart';
import 'package:carpool_mobile/features/search/domain/search_result.dart';

class _MockSearchRepository extends Mock implements SearchRepository {}

void main() {
  setUpAll(() {
    registerFallbackValue(const SearchFilters());
  });

  group('SearchFiltersController', () {
    late ProviderContainer container;

    setUp(() {
      container = ProviderContainer();
    });

    tearDown(() {
      container.dispose();
    });

    test('initial state matches SearchFilters defaults', () {
      final filters = container.read(searchFiltersProvider);
      expect(filters.city, isNull);
      expect(filters.withDriver, isFalse);
      expect(filters.sort, SearchSort.relevance);
      expect(filters.page, 1);
      expect(filters.pageSize, 20);
    });

    test('setCity resets page to 1', () {
      final controller = container.read(searchFiltersProvider.notifier);

      // Advance to page 3 first
      controller.nextPage();
      controller.nextPage();
      expect(container.read(searchFiltersProvider).page, 3);

      controller.setCity('Dakar');

      final state = container.read(searchFiltersProvider);
      expect(state.city, 'Dakar');
      expect(state.page, 1);
    });

    test('setDates resets page to 1', () {
      final controller = container.read(searchFiltersProvider.notifier);
      controller.nextPage();

      final from = DateTime(2026, 6, 1);
      final to = DateTime(2026, 6, 10);
      controller.setDates(from, to);

      final state = container.read(searchFiltersProvider);
      expect(state.fromDate, from);
      expect(state.toDate, to);
      expect(state.page, 1);
    });

    test('setTransmission resets page to 1', () {
      final controller = container.read(searchFiltersProvider.notifier);
      controller.nextPage();
      controller.setTransmission('auto');

      final state = container.read(searchFiltersProvider);
      expect(state.transmission, 'auto');
      expect(state.page, 1);
    });

    test('setWithDriver resets page to 1', () {
      final controller = container.read(searchFiltersProvider.notifier);
      controller.nextPage();
      controller.setWithDriver(true);

      final state = container.read(searchFiltersProvider);
      expect(state.withDriver, isTrue);
      expect(state.page, 1);
    });

    test('setMinSeats resets page to 1', () {
      final controller = container.read(searchFiltersProvider.notifier);
      controller.nextPage();
      controller.setMinSeats(5);

      final state = container.read(searchFiltersProvider);
      expect(state.minSeats, 5);
      expect(state.page, 1);
    });

    test('setPriceMax resets page to 1', () {
      final controller = container.read(searchFiltersProvider.notifier);
      controller.nextPage();
      controller.setPriceMax(30000);

      final state = container.read(searchFiltersProvider);
      expect(state.priceMaxFcfa, 30000);
      expect(state.page, 1);
    });

    test('setSort resets page to 1', () {
      final controller = container.read(searchFiltersProvider.notifier);
      controller.nextPage();
      controller.setSort(SearchSort.priceAsc);

      final state = container.read(searchFiltersProvider);
      expect(state.sort, SearchSort.priceAsc);
      expect(state.page, 1);
    });

    test('nextPage increments page by 1', () {
      final controller = container.read(searchFiltersProvider.notifier);
      controller.nextPage();
      expect(container.read(searchFiltersProvider).page, 2);
      controller.nextPage();
      expect(container.read(searchFiltersProvider).page, 3);
    });

    test('reset returns initial state', () {
      final controller = container.read(searchFiltersProvider.notifier);
      controller.setCity('Abidjan');
      controller.setWithDriver(true);
      controller.setSort(SearchSort.priceDesc);
      controller.nextPage();

      controller.reset();

      final state = container.read(searchFiltersProvider);
      expect(state.city, isNull);
      expect(state.withDriver, isFalse);
      expect(state.sort, SearchSort.relevance);
      expect(state.page, 1);
    });
  });

  group('searchResultsProvider', () {
    test('calls repository with current filters', () async {
      final mockRepo = _MockSearchRepository();

      when(() => mockRepo.search(any())).thenAnswer(
        (_) async => const SearchResponse(
          items: [],
          page: 1,
          pageSize: 20,
          total: 0,
        ),
      );

      final container = ProviderContainer(
        overrides: [
          searchRepositoryProvider.overrideWithValue(mockRepo),
        ],
      );
      addTearDown(container.dispose);

      await container.read(searchResultsProvider.future);

      verify(() => mockRepo.search(any())).called(1);
    });

    test('refetches when filters change', () async {
      final mockRepo = _MockSearchRepository();

      when(() => mockRepo.search(any())).thenAnswer(
        (_) async => const SearchResponse(
          items: [],
          page: 1,
          pageSize: 20,
          total: 0,
        ),
      );

      final container = ProviderContainer(
        overrides: [
          searchRepositoryProvider.overrideWithValue(mockRepo),
        ],
      );
      addTearDown(container.dispose);

      await container.read(searchResultsProvider.future);
      container.read(searchFiltersProvider.notifier).setCity('Dakar');
      await container.read(searchResultsProvider.future);

      verify(() => mockRepo.search(any())).called(greaterThanOrEqualTo(2));
    });
  });
}
