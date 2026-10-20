import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:wayicar/features/search/data/search_local_store.dart';
import 'package:wayicar/features/search/domain/catalog_vehicle.dart';
import 'package:wayicar/features/search/domain/favorites.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_results.dart';

import '../search_fixtures.dart';

void main() {
  late Directory dir;
  late HiveSearchLocalStore store;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('wayicar_search');
    Hive.init(dir.path);
    store = HiveSearchLocalStore(await Hive.openBox<String>(HiveSearchLocalStore.boxName));
  });

  tearDown(() async {
    await Hive.deleteFromDisk();
    await dir.delete(recursive: true);
  });

  test('keeps the last results with their criteria and freshness', () async {
    final savedAt = DateTime.utc(2026, 10, 20, 10);
    await store.writeLastSearch(CachedSearch(
      criteria: const SearchCriteria(city: 'Cotonou'),
      results: [VehicleResult.fromJson(resultJson())],
      total: 12,
      savedAt: savedAt,
    ));

    final cached = store.readLastSearch()!;
    expect(cached.criteria, const SearchCriteria(city: 'Cotonou'));
    expect(cached.results.single.id, 'v1');
    expect(cached.total, 12);
    expect(cached.savedAt, savedAt);
  });

  test('keeps the comparison list for visitors too', () async {
    expect(store.readCompareIds(), isEmpty);
    await store.writeCompareIds(['v1', 'v2']);
    expect(store.readCompareIds(), ['v1', 'v2']);
  });

  test('keeps favourites per user, with the pending changes', () async {
    await store.writeFavoriteIds('u1', {'v1'});
    await store.writeFavorites('u1', [FavoriteEntry.fromJson(favoriteJson())]);
    await store.writePendingFavorites('u1', const [FavoriteChange(vehicleId: 'v2', favorite: true)]);

    expect(store.readFavoriteIds('u1'), {'v1'});
    expect(store.readFavoriteIds('u2'), isNull);
    expect(store.readFavorites('u1')!.single.vehicleId, 'v1');
    expect(store.readPendingFavorites('u1'), const [FavoriteChange(vehicleId: 'v2', favorite: true)]);
  });

  test('keeps the last vehicle sheets seen, for offline reading', () async {
    await store.writeVehicle(CatalogVehicle.fromJson(publicVehicleJson()));

    expect(store.readVehicle('v1')!.title, 'Toyota RAV4 · 2020');
    expect(store.readVehicle('v9'), isNull);
  });

  test('remembers the location consent of a visitor', () async {
    expect(store.readLocationConsent(), isFalse);
    await store.writeLocationConsent(true);
    expect(store.readLocationConsent(), isTrue);
  });

  test('ignores a corrupted entry', () async {
    await Hive.box<String>(HiveSearchLocalStore.boxName).put('lastSearch', '{oops');
    expect(store.readLastSearch(), isNull);
  });
}
