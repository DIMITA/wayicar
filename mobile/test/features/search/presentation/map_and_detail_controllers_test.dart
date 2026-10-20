import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/search/data/search_local_store.dart';
import 'package:wayicar/features/search/domain/catalog_vehicle.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/features/search/presentation/catalog_vehicle_controller.dart';
import 'package:wayicar/features/search/presentation/search_map_controller.dart';
import 'package:wayicar/features/search/presentation/search_results_controller.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_records.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';

import '../../../helpers/test_container.dart';
import '../search_fakes.dart';
import '../search_fixtures.dart';

void main() {
  setUpAll(registerSearchFallbacks);

  late MockSearchRepository repository;
  late MemorySearchLocalStore store;
  late ProviderContainer container;

  setUp(() {
    repository = emptySearchRepository();
    store = MemorySearchLocalStore();
    container = makeContainer(overrides: searchOverrides(repository: repository, store: store));
  });

  const area = GeoBounds(minLatitude: 6.3, minLongitude: 2.3, maxLatitude: 6.4, maxLongitude: 2.5);
  final filters = const SearchFilters(categories: {'SUV'});

  group('map', () {
    setUp(() async {
      await container.read(searchResultsProvider.notifier).search(const SearchCriteria(city: 'Cotonou').withFilters(filters));
    });

    test('loads the points of the visible area with the active filters', () async {
      when(() => repository.mapPoints(any())).thenAnswer((_) async => Success(MapPoints.fromJson(const {
            'total': 1,
            'truncated': true,
            'points': [
              {'id': 'v1', 'latitude': 6.35, 'longitude': 2.38, 'dailyPrice': 35000},
            ],
          })));

      await container.read(searchMapProvider.notifier).showArea(area, byUser: false);

      final sent = verify(() => repository.mapPoints(captureAny())).captured.single as SearchCriteria;
      expect(sent.bounds, area);
      expect(sent.filters, filters);
      final state = container.read(searchMapProvider);
      expect(state.points.single.id, 'v1');
      expect(state.truncated, isTrue);
      expect(state.areaChanged, isFalse);
    });

    test('a too wide area asks to zoom without calling the API', () async {
      const wide = GeoBounds(minLatitude: 5, minLongitude: 1, maxLatitude: 8, maxLongitude: 4);

      await container.read(searchMapProvider.notifier).showArea(wide, byUser: true);

      expect(container.read(searchMapProvider).tooLarge, isTrue);
      verifyNever(() => repository.mapPoints(any()));
    });

    test('a move by the user is remembered for the list, then synchronised', () async {
      await container.read(searchMapProvider.notifier).showArea(area, byUser: true);
      expect(container.read(searchMapProvider).areaChanged, isTrue);

      await container.read(searchMapProvider.notifier).syncList();

      expect(container.read(searchResultsProvider).criteria?.bounds, area);
      expect(container.read(searchMapProvider).areaChanged, isFalse);
    });

    test('selecting a marker remembers the vehicle', () {
      container.read(searchMapProvider.notifier).select('v1');
      expect(container.read(searchMapProvider).selectedId, 'v1');
    });
  });

  group('vehicle sheet', () {
    test('loads the public sheet and keeps it for offline reading', () async {
      when(() => repository.vehicle('v1')).thenAnswer((_) async => Success(CatalogVehicle.fromJson(publicVehicleJson())));

      final vehicle = await container.read(catalogVehicleProvider('v1').future);

      expect(vehicle.title, 'Toyota RAV4 · 2020');
      expect(store.vehicles['v1'], isNotNull);
    });

    test('offline, shows the copy kept earlier', () async {
      store.vehicles['v1'] = CatalogVehicle.fromJson(publicVehicleJson());
      when(() => repository.vehicle('v1')).thenAnswer((_) async => const Failure(offline));

      final vehicle = await container.read(catalogVehicleProvider('v1').future);

      expect(vehicle.id, 'v1');
    });

    test('the rental period starts from the search dates and quotes them', () async {
      final start = DateTime.utc(2026, 11, 2, 8);
      final end = DateTime.utc(2026, 11, 5, 8);
      await container.read(searchResultsProvider.notifier).search(const SearchCriteria(city: 'Cotonou').withPeriod(start, end));
      when(() => repository.quote('v1', startAt: start, endAt: end))
          .thenAnswer((_) async => Success(VehicleQuote.fromJson(quoteJson())));

      expect(container.read(rentalPeriodProvider('v1'))?.startAt, start);
      final quote = await container.read(vehicleQuoteProvider('v1').future);

      expect(quote?.totalAmount, 130000);
    });

    test('without dates there is no quote', () async {
      expect(await container.read(vehicleQuoteProvider('v1').future), isNull);
      verifyNever(() => repository.quote(any(), startAt: any(named: 'startAt'), endAt: any(named: 'endAt')));
    });

    test('the availability calendar loads the month in the vehicle zone and moves forward', () async {
      when(() => repository.availability('v1', any())).thenAnswer((_) async => Success(PublicAvailability.fromJson(
            availabilityJson(unavailable: [
              {'startAt': '2026-10-22T00:00:00.000Z', 'endAt': '2026-10-23T00:00:00.000Z'},
            ]),
          )));
      final key = (vehicleId: 'v1', timezone: 'Africa/Porto-Novo');
      container.listen(publicCalendarProvider(key), (_, _) {});
      await pumpEventQueue();

      final state = container.read(publicCalendarProvider(key));
      expect((state.year, state.month), (2026, 10));
      final window = verify(() => repository.availability('v1', captureAny())).captured.single as Period;
      expect(window.startAt, DateTime.utc(2026, 9, 30, 23));
      expect(state.busyDays, {22, 23});

      await container.read(publicCalendarProvider(key).notifier).showMonth(1);
      expect(container.read(publicCalendarProvider(key)).month, 11);
    });

    test('the public position comes from the search results', () async {
      when(() => repository.search(any(), page: any(named: 'page'), pageSize: any(named: 'pageSize')))
          .thenAnswer((_) async => Success(SearchPage.fromJson(pageJson())));
      await container.read(searchResultsProvider.notifier).search(const SearchCriteria(city: 'Cotonou'));

      expect(container.read(approximatePositionProvider('v1')), const GeoPoint(6.35, 2.38));
      expect(container.read(approximatePositionProvider('unknown')), isNull);
    });
  });
}
