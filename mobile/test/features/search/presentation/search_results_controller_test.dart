import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/search/data/search_local_store.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/features/search/presentation/search_results_controller.dart';

import '../../../helpers/test_container.dart';
import '../search_fakes.dart';
import '../search_fixtures.dart';

void main() {
  setUpAll(registerSearchFallbacks);

  late MockSearchRepository repository;
  late MemorySearchLocalStore store;
  late ProviderContainer container;

  const criteria = SearchCriteria(city: 'Cotonou');

  setUp(() {
    repository = emptySearchRepository();
    store = MemorySearchLocalStore();
    container = makeContainer(overrides: searchOverrides(repository: repository, store: store));
  });

  SearchResultsController controller() => container.read(searchResultsProvider.notifier);
  SearchState state() => container.read(searchResultsProvider);

  void answerPage(int page, Map<String, dynamic> json) =>
      when(() => repository.search(any(), page: page, pageSize: any(named: 'pageSize')))
          .thenAnswer((_) async => Success(SearchPage.fromJson(json)));

  test('starts idle, without criteria', () {
    expect(state().status, SearchStatus.idle);
    expect(state().criteria, isNull);
  });

  test('a search loads the first page and keeps it for offline reading', () async {
    answerPage(1, pageJson(total: 37, results: [resultJson(id: 'a'), resultJson(id: 'b')]));

    await controller().search(criteria);

    expect(state().status, SearchStatus.ready);
    expect(state().results.map((r) => r.id), ['a', 'b']);
    expect(state().total, 37);
    expect(state().hasMore, isTrue);
    expect(store.lastSearch?.criteria, criteria);
    expect(store.lastSearch?.savedAt, searchNow);
  });

  test('load more asks for the next page and skips the duplicates', () async {
    answerPage(1, pageJson(pageSize: 2, total: 3, results: [resultJson(id: 'a'), resultJson(id: 'b')]));
    answerPage(2, pageJson(page: 2, pageSize: 2, total: 3, results: [resultJson(id: 'b'), resultJson(id: 'c')]));

    await controller().search(criteria);
    await controller().loadMore();

    expect(state().results.map((r) => r.id), ['a', 'b', 'c']);
    expect(state().hasMore, isFalse);
    await controller().loadMore();
    verify(() => repository.search(any(), page: 2, pageSize: any(named: 'pageSize'))).called(1);
  });

  test('a failed next page keeps the results and offers a retry', () async {
    answerPage(1, pageJson(pageSize: 1, total: 2));
    when(() => repository.search(any(), page: 2, pageSize: any(named: 'pageSize')))
        .thenAnswer((_) async => const Failure(offline));

    await controller().search(criteria);
    await controller().loadMore();

    expect(state().results, hasLength(1));
    expect(state().moreFailure, offline);
    expect(state().loadingMore, isFalse);
  });

  test('an empty search keeps the widened alternatives', () async {
    answerPage(1, pageJson(results: [], alternatives: {'reason': 'WIDER_AREA', 'radiusKm': 100, 'results': [resultJson()]}));

    await controller().search(const SearchCriteria().withPosition(const GeoPoint(6.35, 2.38)));

    expect(state().isEmpty, isTrue);
    expect(state().alternatives?.results, hasLength(1));
  });

  test('offline, the last results are shown with their date', () async {
    store.lastSearch = CachedSearch(
      criteria: const SearchCriteria(city: 'Porto-Novo'),
      results: [VehicleResult.fromJson(resultJson(id: 'cached'))],
      total: 1,
      savedAt: DateTime.utc(2026, 10, 20, 9),
    );
    when(() => repository.search(any(), page: any(named: 'page'), pageSize: any(named: 'pageSize')))
        .thenAnswer((_) async => const Failure(offline));

    await controller().search(criteria);

    expect(state().status, SearchStatus.ready);
    expect(state().results.single.id, 'cached');
    expect(state().cachedAt, DateTime.utc(2026, 10, 20, 9));
    expect(state().criteria, const SearchCriteria(city: 'Porto-Novo'));
    expect(state().hasMore, isFalse);
  });

  test('offline without a copy, or refused by the API, the failure is shown', () async {
    when(() => repository.search(any(), page: any(named: 'page'), pageSize: any(named: 'pageSize')))
        .thenAnswer((_) async => Failure(apiError('PERIOD_IN_PAST', 'La date de début est déjà passée.')));

    await controller().search(criteria);

    expect(state().status, SearchStatus.failure);
    expect(state().failure?.code, 'PERIOD_IN_PAST');
  });

  test('filters and sort restart from the first page', () async {
    answerPage(1, pageJson());

    await controller().search(criteria);
    await controller().applyFilters(const SearchFilters(categories: {'SUV'}));
    await controller().sortBy(SearchSort.priceAsc);

    final sent = verify(() => repository.search(captureAny(), page: 1, pageSize: any(named: 'pageSize'))).captured;
    expect(sent.last, criteria.withFilters(const SearchFilters(categories: {'SUV'})).withSort(SearchSort.priceAsc));
  });

  test('a late answer of a previous search is ignored', () async {
    final slow = Completer<Result<SearchPage>>();
    when(() => repository.search(const SearchCriteria(city: 'Lent'), page: 1, pageSize: any(named: 'pageSize')))
        .thenAnswer((_) => slow.future);
    answerPage(1, pageJson(results: [resultJson(id: 'fresh')]));

    final first = controller().search(const SearchCriteria(city: 'Lent'));
    await controller().search(criteria);
    slow.complete(Success(SearchPage.fromJson(pageJson(results: [resultJson(id: 'stale')]))));
    await first;

    expect(state().results.single.id, 'fresh');
  });

  test('the visible map area becomes the place of the list', () async {
    answerPage(1, pageJson());
    const bounds = GeoBounds(minLatitude: 6.3, minLongitude: 2.3, maxLatitude: 6.4, maxLongitude: 2.5);

    await controller().search(criteria);
    await controller().searchArea(bounds);

    expect(state().criteria?.bounds, bounds);
  });
}
