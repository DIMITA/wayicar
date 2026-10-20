import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/search/domain/favorites.dart';
import 'package:wayicar/features/search/domain/map_clusters.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_period.dart';
import 'package:wayicar/features/search/domain/search_results.dart';

void main() {
  final now = DateTime.utc(2026, 10, 20, 10);

  group('search period', () {
    test('a future period is valid', () {
      expect(validateSearchPeriod(now.add(const Duration(days: 1)), now.add(const Duration(days: 3)), now), isNull);
    });

    test('the end must follow the start', () {
      final start = now.add(const Duration(days: 2));
      expect(validateSearchPeriod(start, start, now), 'La date de fin doit être postérieure à la date de début.');
    });

    test('the start cannot be in the past, with 15 minutes of tolerance', () {
      expect(validateSearchPeriod(now.subtract(const Duration(minutes: 10)), now.add(const Duration(days: 1)), now),
          isNull);
      expect(
        validateSearchPeriod(now.subtract(const Duration(hours: 1)), now.add(const Duration(days: 1)), now),
        'La date de début est déjà passée. Choisissez une date à venir.',
      );
    });

    test('bookings open 365 days ahead at most', () {
      expect(
        validateSearchPeriod(now.add(const Duration(days: 400)), now.add(const Duration(days: 402)), now),
        'Les réservations s’ouvrent 365 jours à l’avance au maximum.',
      );
    });

    test('combines a day and a time of day in the phone zone', () {
      final instant = atTimeOfDay(DateTime(2026, 11, 2), hour: 9, minute: 30);

      expect(instant, DateTime(2026, 11, 2, 9, 30));
    });

    test('summarises a period in French', () {
      expect(
        formatSearchPeriod(DateTime(2026, 11, 2, 9), DateTime(2026, 11, 5, 18)),
        '2 nov. 09h00 → 5 nov. 18h00',
      );
    });
  });

  group('map clusters', () {
    MapPoint point(String id, double lat, double lng, int price) =>
        MapPoint(id: id, position: GeoPoint(lat, lng), dailyPrice: price);

    test('vehicles sharing the public point always merge, showing the lowest price', () {
      final clusters = clusterPoints([point('a', 6.35, 2.38, 40000), point('b', 6.35, 2.38, 30000)], zoom: 18);

      expect(clusters, hasLength(1));
      expect(clusters.single.count, 2);
      expect(clusters.single.minPrice, 30000);
    });

    test('distant vehicles stay apart when zoomed in and merge when zoomed out', () {
      final points = [point('a', 6.35, 2.38, 40000), point('b', 6.37, 2.42, 30000)];

      expect(clusterPoints(points, zoom: 15), hasLength(2));
      expect(clusterPoints(points, zoom: 8), hasLength(1));
    });

    test('a single point keeps its own position', () {
      final cluster = clusterPoints([point('a', 6.35, 2.38, 40000)], zoom: 12).single;

      expect(cluster.isSingle, isTrue);
      expect(cluster.center, const GeoPoint(6.35, 2.38));
    });
  });

  group('offline favourite queue', () {
    test('keeps the last wish per vehicle', () {
      var queue = <FavoriteChange>[];
      queue = enqueueFavoriteChange(queue, const FavoriteChange(vehicleId: 'v1', favorite: true));
      queue = enqueueFavoriteChange(queue, const FavoriteChange(vehicleId: 'v2', favorite: true));
      queue = enqueueFavoriteChange(queue, const FavoriteChange(vehicleId: 'v1', favorite: false));

      expect(queue, const [
        FavoriteChange(vehicleId: 'v2', favorite: true),
        FavoriteChange(vehicleId: 'v1', favorite: false),
      ]);
    });
  });
}
