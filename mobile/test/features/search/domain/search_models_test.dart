import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/search/domain/catalog_vehicle.dart';
import 'package:wayicar/features/search/domain/comparison.dart';
import 'package:wayicar/features/search/domain/favorites.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_results.dart';

import '../search_fixtures.dart';

void main() {
  group('search page', () {
    test('parses a result card', () {
      final page = SearchPage.fromJson(pageJson(results: [
        resultJson(period: {'days': 3, 'totalAmount': 94500, 'includedKm': 600}, badges: ['NEW', 'PROMOTION', 'X']),
      ]));
      final result = page.results.single;

      expect(result.title, 'Toyota Corolla · 2019');
      expect(result.dailyPrice, 35000);
      expect(result.period?.totalAmount, 94500);
      expect(result.period?.days, 3);
      expect(result.distanceKm, 1.4);
      expect(result.ratingAverage, 4.6);
      expect(result.badges, [ListingBadge.newListing, ListingBadge.promotion]);
      expect(result.approximate, const GeoPoint(6.35, 2.38));
      expect(result.placeLabel, 'Fidjrossè, Cotonou');
      expect(result.favorite, isFalse);
    });

    test('knows whether more pages exist', () {
      expect(SearchPage.fromJson(pageJson(total: 37)).hasMore, isTrue);
      expect(SearchPage.fromJson(pageJson(page: 2, total: 37)).hasMore, isFalse);
    });

    test('parses the widened alternatives of an empty search', () {
      final page = SearchPage.fromJson(pageJson(
        results: [],
        alternatives: {
          'reason': 'WIDER_AREA',
          'radiusKm': 100,
          'results': [resultJson(id: 'far')],
        },
      ));

      expect(page.isEmpty, isTrue);
      expect(page.alternatives?.radiusKm, 100);
      expect(page.alternatives?.results.single.id, 'far');
    });

    test('a visitor has no favourite flag', () {
      expect(VehicleResult.fromJson(resultJson(favorite: null)).favorite, isNull);
    });
  });

  test('facets count the results per value', () {
    final facets = SearchFacets.fromJson(facetsJson());

    expect(facets.count('categories', 'SUV'), 2);
    expect(facets.count('categories', 'VAN'), 0);
    expect(facets.count('instantBooking', 'true'), 1);
  });

  test('map points and their truncation flag', () {
    final map = MapPoints.fromJson(const {
      'total': 600,
      'truncated': true,
      'points': [
        {'id': 'v1', 'latitude': 6.35, 'longitude': 2.38, 'dailyPrice': 35000},
      ],
    });

    expect(map.truncated, isTrue);
    expect(map.points.single.position, const GeoPoint(6.35, 2.38));
    expect(map.points.single.dailyPrice, 35000);
  });

  test('saved search and history entries carry replayable criteria', () {
    final saved = SavedSearch.fromJson(const {
      'id': 's1',
      'name': 'SUV pas chers',
      'criteria': {'city': 'Cotonou', 'categories': ['SUV'], 'maxPrice': 48000},
      'createdAt': '2026-10-19T10:00:00.000Z',
    });
    final history = SearchHistoryEntry.fromJson(const {
      'id': 'h1',
      'criteria': {'city': 'Cotonou'},
      'searchedAt': '2026-10-19T10:00:00.000Z',
    });

    expect(saved.criteria.filters.categories, {'SUV'});
    expect(saved.criteria.filters.maxPrice, 48000);
    expect(history.criteria.city, 'Cotonou');
  });

  group('public vehicle', () {
    test('parses the public sheet of MFC-03G', () {
      final vehicle = CatalogVehicle.fromJson(publicVehicleJson());

      expect(vehicle.title, 'Toyota RAV4 · 2020');
      expect(vehicle.photoUrls, ['http://files.test/p1.jpg', 'http://files.test/p2.jpg']);
      expect(vehicle.ownerFirstName, 'Awa');
      expect(vehicle.ratingAverage, 4.8);
      expect(vehicle.ratingCount, 12);
      expect(vehicle.pricing.dailyPrice, 45000);
      expect(vehicle.options.single.code, 'CHILD_SEAT');
      expect(vehicle.location.timezone, 'Africa/Porto-Novo');
      expect(vehicle.location.shortLabel, 'Fidjrossè, Cotonou');
    });

    test('falls back to the main photo when the gallery is empty', () {
      final vehicle = CatalogVehicle.fromJson({...publicVehicleJson(), 'photos': [], 'mainPhotoUrl': 'http://m.jpg'});

      expect(vehicle.photoUrls, ['http://m.jpg']);
    });

    test('public availability lists the busy periods', () {
      final availability = PublicAvailability.fromJson(availabilityJson(unavailable: [
        {'startAt': '2026-11-03T00:00:00.000Z', 'endAt': '2026-11-05T00:00:00.000Z'},
      ]));

      expect(availability.unavailable.single.startAt, DateTime.utc(2026, 11, 3));
    });
  });

  test('favourite entries carry their status', () {
    final favorite = FavoriteEntry.fromJson(favoriteJson(status: 'SUSPENDED'));

    expect(favorite.vehicleId, 'v1');
    expect(favorite.status, FavoriteStatus.suspended);
    expect(favorite.status.label, 'Suspendu');
    expect(favorite.title, 'Toyota Corolla · 2019');
    expect(favorite.dailyPrice, 35000);
    expect(FavoriteStatus.fromApi('???'), FavoriteStatus.unavailable);
  });

  group('comparison', () {
    test('parses listed, unavailable and removed vehicles', () {
      final comparison = Comparison.fromJson(comparisonJson());

      expect(comparison.periodDays, 3);
      expect(comparison.items[0].quote?.totalAmount, 130000);
      expect(comparison.items[1].bookable, isFalse);
      expect(comparison.items[1].unavailableReasons, ['BLOCKED']);
      expect(comparison.items[2].listed, isFalse);
      expect(comparison.items[2].vehicle, isNull);
      expect(comparison.differs(CompareCriterion.model), isTrue);
      expect(comparison.differs(CompareCriterion.seats), isFalse);
    });

    test('each criterion reads its value from the item', () {
      final item = Comparison.fromJson(comparisonJson()).items.first;

      expect(CompareCriterion.dailyPrice.valueOf(item), formatFcfa(45000));
      expect(CompareCriterion.totalAmount.valueOf(item), formatFcfa(130000));
      expect(CompareCriterion.energy.valueOf(item), 'Hybride');
      expect(CompareCriterion.includedKmPerDay.valueOf(item), '200 km');
      expect(CompareCriterion.instantBooking.valueOf(item), 'Oui');
      expect(CompareCriterion.evRangeKm.valueOf(item), '—');
      expect(CompareCriterion.distanceKm.valueOf(item), '0 km');
    });
  });
}
