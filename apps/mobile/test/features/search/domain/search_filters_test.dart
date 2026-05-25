import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/search/domain/search_filters.dart';

void main() {
  group('SearchFilters.toQueryParams', () {
    test('omits null and default-false fields', () {
      const filters = SearchFilters();
      final params = filters.toQueryParams();

      expect(params.containsKey('city'), isFalse);
      expect(params.containsKey('fromDate'), isFalse);
      expect(params.containsKey('toDate'), isFalse);
      expect(params.containsKey('transmission'), isFalse);
      expect(params.containsKey('withDriver'), isFalse);
      expect(params.containsKey('minSeats'), isFalse);
      expect(params.containsKey('priceMaxFcfa'), isFalse);

      // Always-present fields
      expect(params['sort'], 'relevance');
      expect(params['page'], 1);
      expect(params['pageSize'], 20);
    });

    test('encodes dates as YYYY-MM-DD', () {
      final filters = SearchFilters(
        fromDate: DateTime(2026, 6, 1),
        toDate: DateTime(2026, 6, 15),
      );
      final params = filters.toQueryParams();

      expect(params['fromDate'], '2026-06-01');
      expect(params['toDate'], '2026-06-15');
    });

    test('pads single-digit month and day', () {
      final filters = SearchFilters(fromDate: DateTime(2026, 1, 5));
      final params = filters.toQueryParams();
      expect(params['fromDate'], '2026-01-05');
    });

    test('includes withDriver as string true when set', () {
      const filters = SearchFilters(withDriver: true);
      final params = filters.toQueryParams();
      expect(params['withDriver'], 'true');
    });

    test('includes optional numeric fields when set', () {
      const filters = SearchFilters(minSeats: 4, priceMaxFcfa: 25000);
      final params = filters.toQueryParams();
      expect(params['minSeats'], 4);
      expect(params['priceMaxFcfa'], 25000);
    });

    test('includes city when non-empty', () {
      const filters = SearchFilters(city: 'Dakar');
      final params = filters.toQueryParams();
      expect(params['city'], 'Dakar');
    });

    test('omits city when empty string', () {
      const filters = SearchFilters(city: '');
      final params = filters.toQueryParams();
      expect(params.containsKey('city'), isFalse);
    });

    test('encodes sort apiValue', () {
      const filters = SearchFilters(sort: SearchSort.priceAsc);
      final params = filters.toQueryParams();
      expect(params['sort'], 'price_asc');
    });
  });

  group('SearchFilters.copyWith', () {
    test('preserves unchanged fields', () {
      const original = SearchFilters(
        city: 'Abidjan',
        withDriver: true,
        minSeats: 5,
        sort: SearchSort.priceDesc,
        page: 3,
        pageSize: 10,
      );
      final copy = original.copyWith(city: 'Dakar');

      expect(copy.city, 'Dakar');
      expect(copy.withDriver, true);
      expect(copy.minSeats, 5);
      expect(copy.sort, SearchSort.priceDesc);
      expect(copy.page, 3);
      expect(copy.pageSize, 10);
    });

    test('can null out nullable fields', () {
      const original = SearchFilters(
        city: 'Dakar',
        transmission: 'auto',
        minSeats: 4,
      );
      final copy = original.copyWith(
        city: null,
        transmission: null,
        minSeats: null,
      );

      expect(copy.city, isNull);
      expect(copy.transmission, isNull);
      expect(copy.minSeats, isNull);
    });

    test('can null out date fields', () {
      final original = SearchFilters(
        fromDate: DateTime(2026, 6, 1),
        toDate: DateTime(2026, 6, 10),
      );
      final copy = original.copyWith(fromDate: null, toDate: null);

      expect(copy.fromDate, isNull);
      expect(copy.toDate, isNull);
    });
  });
}
