import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/auth_interceptor.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/search/data/api_search_repository.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../search_fixtures.dart';

void main() {
  late FakeHttpAdapter adapter;
  late ApiSearchRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiSearchRepository(dio: fakeDio(adapter));
  });

  const criteria = SearchCriteria(city: 'Cotonou', filters: SearchFilters(categories: {'SUV'}));

  test('search sends the criteria and the page', () async {
    adapter.enqueueJson(200, pageJson());

    final result = await repository.search(criteria, page: 2);

    final request = adapter.requests.single;
    expect(request.path, '/search/vehicles');
    expect(request.queryParameters, {'city': 'Cotonou', 'categories': 'SUV', 'page': '2'});
    expect((result as Success).value.results.single.id, 'v1');
  });

  test('facets and map points use the same criteria', () async {
    adapter
      ..enqueueJson(200, facetsJson())
      ..enqueueJson(200, {'total': 0, 'truncated': false, 'points': []});

    await repository.facets(criteria);
    await repository.mapPoints(criteria);

    expect(adapter.requests.map((r) => r.path), ['/search/vehicles/facets', '/search/vehicles/map']);
    expect(adapter.requests.first.queryParameters['categories'], 'SUV');
  });

  test('a refused search returns the API message', () async {
    adapter.enqueueJson(422, {
      'statusCode': 422,
      'code': 'SEARCH_LOCATION_REQUIRED',
      'message': 'Indiquez une ville ou une adresse, ou autorisez la géolocalisation, pour lancer la recherche.',
    });

    final result = await repository.search(const SearchCriteria());

    expect((result as Failure).failure.code, 'SEARCH_LOCATION_REQUIRED');
  });

  test('public sheet, quote and availability of a vehicle', () async {
    adapter
      ..enqueueJson(200, publicVehicleJson())
      ..enqueueJson(200, quoteJson())
      ..enqueueJson(200, availabilityJson());

    await repository.vehicle('v1');
    await repository.quote('v1', startAt: DateTime.utc(2026, 11, 2, 8), endAt: DateTime.utc(2026, 11, 5, 8));
    await repository.availability('v1', Period(DateTime.utc(2026, 11), DateTime.utc(2026, 12)));

    expect(adapter.requests.map((r) => r.path), ['/vehicles/v1', '/vehicles/v1/quote', '/vehicles/v1/availability']);
    expect(adapter.requests[1].queryParameters,
        {'startAt': '2026-11-02T08:00:00.000Z', 'endAt': '2026-11-05T08:00:00.000Z'});
    expect(adapter.requests[2].queryParameters,
        {'from': '2026-11-01T00:00:00.000Z', 'to': '2026-12-01T00:00:00.000Z'});
  });

  test('compare keeps the order of the ids', () async {
    adapter.enqueueJson(200, comparisonJson());

    await repository.compare(['v2', 'v1'], position: const GeoPoint(6.35, 2.38));

    expect(adapter.requests.single.path, '/search/compare');
    expect(adapter.requests.single.queryParameters, {'ids': 'v2,v1', 'latitude': '6.35', 'longitude': '2.38'});
  });

  test('saved searches: list, save with JSON criteria, delete', () async {
    final saved = {'id': 's1', 'name': 'SUV', 'criteria': criteria.toJson(), 'createdAt': '2026-10-19T10:00:00Z'};
    adapter
      ..enqueueJson(200, [saved])
      ..enqueueJson(201, saved)
      ..enqueueJson(204);

    await repository.savedSearches();
    await repository.saveSearch('SUV', criteria);
    await repository.deleteSavedSearch('s1');

    expect(adapter.requests.map((r) => '${r.method} ${r.path}'),
        ['GET /me/saved-searches', 'POST /me/saved-searches', 'DELETE /me/saved-searches/s1']);
    expect(adapter.requests[1].data, {
      'name': 'SUV',
      'criteria': {'city': 'Cotonou', 'categories': ['SUV']},
    });
  });

  test('history: list and clear', () async {
    adapter
      ..enqueueJson(200, [
        {'id': 'h1', 'criteria': {'city': 'Cotonou'}, 'searchedAt': '2026-10-19T10:00:00Z'},
      ])
      ..enqueueJson(204);

    final history = await repository.history();
    await repository.clearHistory();

    expect((history as Success).value.single.criteria.city, 'Cotonou');
    expect(adapter.requests.last.method, 'DELETE');
  });

  test('favourites: list, ids, idempotent add and remove', () async {
    adapter
      ..enqueueJson(200, [favoriteJson()])
      ..enqueueJson(200, ['v1', 'v2'])
      ..enqueueJson(200, {'vehicleId': 'v3', 'addedAt': '2026-10-19T10:00:00Z'})
      ..enqueueJson(204);

    await repository.favorites();
    final ids = await repository.favoriteIds();
    await repository.addFavorite('v3');
    await repository.removeFavorite('v3');

    expect((ids as Success).value, {'v1', 'v2'});
    expect(adapter.requests.map((r) => '${r.method} ${r.path}'), [
      'GET /me/favorites',
      'GET /me/favorites/ids',
      'PUT /me/favorites/v3',
      'DELETE /me/favorites/v3',
    ]);
  });

  test('a preview stays out of the search history: it is sent without session', () async {
    adapter.enqueueJson(200, pageJson());

    final result = await repository.preview(criteria, size: 10);

    final request = adapter.requests.single;
    expect(request.path, '/search/vehicles');
    expect(request.queryParameters, {'city': 'Cotonou', 'categories': 'SUV', 'page': '1', 'pageSize': '10'});
    expect(request.extra, containsPair(AuthInterceptor.anonymous.keys.single, true));
    expect((result as Success).value.results.single.id, 'v1');
  });
}
