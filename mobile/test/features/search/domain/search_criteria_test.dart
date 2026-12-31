import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';

void main() {
  final start = DateTime.utc(2026, 11, 2, 9);
  final end = DateTime.utc(2026, 11, 5, 9);

  group('query parameters', () {
    test('a city search sends the city only', () {
      expect(const SearchCriteria(city: 'Cotonou').toQuery(), {'city': 'Cotonou'});
    });

    test('lists are comma separated, period in ISO UTC, sort only when not the default', () {
      final criteria = const SearchCriteria(city: 'Cotonou')
          .withPeriod(start, end)
          .withSort(SearchSort.priceAsc)
          .withFilters(const SearchFilters(
            categories: {'SUV', 'SEDAN'},
            energies: {'DIESEL'},
            transmissions: {'AUTOMATIC'},
            equipment: {'GPS'},
            minPrice: 10000,
            maxPrice: 48000,
            minSeats: 5,
            minIncludedKmPerDay: 200,
            minRating: 4,
            minReviews: 3,
            instantBooking: true,
            delivery: true,
            brand: 'Toyota',
            model: 'RAV4',
          ));

      expect(criteria.toQuery(), {
        'city': 'Cotonou',
        'startAt': '2026-11-02T09:00:00.000Z',
        'endAt': '2026-11-05T09:00:00.000Z',
        'minPrice': '10000',
        'maxPrice': '48000',
        'categories': 'SEDAN,SUV',
        'brand': 'Toyota',
        'model': 'RAV4',
        'transmissions': 'AUTOMATIC',
        'energies': 'DIESEL',
        'minSeats': '5',
        'minIncludedKmPerDay': '200',
        'minRating': '4',
        'minReviews': '3',
        'equipment': 'GPS',
        'instantBooking': 'true',
        'delivery': 'true',
        'sort': 'PRICE_ASC',
      });
    });

    test('a position search sends the coordinates and the radius', () {
      final criteria = const SearchCriteria().withPosition(const GeoPoint(6.35, 2.38), radiusKm: 15);

      expect(criteria.toQuery(), {'latitude': '6.35', 'longitude': '2.38', 'radiusKm': '15'});
    });

    test('the map area replaces the radius but keeps the position for the distance', () {
      final criteria = const SearchCriteria()
          .withPosition(const GeoPoint(6.35, 2.38), radiusKm: 15)
          .withBounds(const GeoBounds(minLatitude: 6.3, minLongitude: 2.3, maxLatitude: 6.4, maxLongitude: 2.5));

      expect(criteria.toQuery(), {
        'latitude': '6.35',
        'longitude': '2.38',
        'minLatitude': '6.3',
        'minLongitude': '2.3',
        'maxLatitude': '6.4',
        'maxLongitude': '2.5',
      });
    });

    test('choosing a city forgets the position and the map area', () {
      final criteria = const SearchCriteria()
          .withPosition(const GeoPoint(6.35, 2.38))
          .withCity('Porto-Novo');

      expect(criteria.toQuery(), {'city': 'Porto-Novo'});
    });

    test('distance sort falls back to relevance without a position', () {
      expect(const SearchCriteria(city: 'Cotonou').withSort(SearchSort.distance).sort, SearchSort.relevance);
    });
  });

  group('saved criteria (JSON)', () {
    test('round trip keeps every criterion, lists as arrays', () {
      final criteria = const SearchCriteria(city: 'Cotonou')
          .withPeriod(start, end)
          .withFilters(const SearchFilters(categories: {'SUV'}, maxPrice: 48000, instantBooking: false));

      final json = criteria.toJson();

      expect(json['categories'], ['SUV']);
      expect(json['maxPrice'], 48000);
      expect(json['instantBooking'], false);
      expect(SearchCriteria.fromJson(json), criteria);
    });

    test('reads the history format of the API, including comma strings and numeric strings', () {
      final criteria = SearchCriteria.fromJson(const {
        'latitude': 6.35,
        'longitude': '2.38',
        'radiusKm': 15,
        'categories': 'SUV,SEDAN',
        'sort': 'DISTANCE',
        'unknownKey': 'ignored',
      });

      expect(criteria.position, const GeoPoint(6.35, 2.38));
      expect(criteria.radiusKm, 15);
      expect(criteria.filters.categories, {'SUV', 'SEDAN'});
      expect(criteria.sort, SearchSort.distance);
    });
  });

  group('filters', () {
    test('count the active filters, a price range counts once', () {
      const filters = SearchFilters(minPrice: 1000, maxPrice: 5000, categories: {'SUV', 'VAN'}, instantBooking: true);

      expect(filters.activeCount, 3);
      expect(const SearchFilters().isEmpty, isTrue);
    });

    test('reset keeps the place, the period and the sort', () {
      final criteria = const SearchCriteria(city: 'Cotonou')
          .withPeriod(start, end)
          .withSort(SearchSort.priceDesc)
          .withFilters(const SearchFilters(categories: {'SUV'}));

      final reset = criteria.withFilters(const SearchFilters());

      expect(reset.filters.isEmpty, isTrue);
      expect(reset.city, 'Cotonou');
      expect(reset.startAt, start);
      expect(reset.sort, SearchSort.priceDesc);
    });

    test('toggling a value adds then removes it', () {
      const filters = SearchFilters();

      final once = filters.toggleCategory('SUV');
      expect(once.categories, {'SUV'});
      expect(once.toggleCategory('SUV').categories, isEmpty);
    });
  });

  group('place', () {
    test('has a location when a city, a position or a map area is set', () {
      expect(const SearchCriteria().hasLocation, isFalse);
      expect(const SearchCriteria(city: '  ').hasLocation, isFalse);
      expect(const SearchCriteria(city: 'Cotonou').hasLocation, isTrue);
      expect(const SearchCriteria().withPosition(const GeoPoint(6, 2)).hasLocation, isTrue);
    });

    test('names the place for the summary', () {
      expect(const SearchCriteria(city: 'Cotonou').placeLabel, 'Cotonou');
      expect(const SearchCriteria().withPosition(const GeoPoint(6, 2)).placeLabel, 'Autour de moi');
      expect(
        const SearchCriteria()
            .withBounds(const GeoBounds(minLatitude: 6, minLongitude: 2, maxLatitude: 6.1, maxLongitude: 2.1))
            .placeLabel,
        'Zone de la carte',
      );
    });
  });

  group('map area', () {
    const bounds = GeoBounds(minLatitude: 6, minLongitude: 2, maxLatitude: 6.5, maxLongitude: 3);

    test('measures its span against the API maximum', () {
      expect(bounds.fitsWithin(2), isTrue);
      expect(bounds.fitsWithin(0.9), isFalse);
    });

    test('tells whether it contains a point', () {
      expect(bounds.contains(const GeoPoint(6.2, 2.5)), isTrue);
      expect(bounds.contains(const GeoPoint(7, 2.5)), isFalse);
    });
  });

  test('« Ville, Pays » is kept as typed and searched by city', () {
    final criteria = const SearchCriteria().withCity('Cotonou, Bénin');

    expect(criteria.placeLabel, 'Cotonou, Bénin');
    expect(criteria.toQuery()['city'], 'Cotonou');
  });
}
