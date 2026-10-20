import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_ce/hive.dart';

import '../domain/catalog_vehicle.dart';
import '../domain/favorites.dart';
import '../domain/search_criteria.dart';
import '../domain/search_results.dart';

/// The last results shown, for offline reading (RG-SRCH-03).
@immutable
class CachedSearch {
  const CachedSearch({required this.criteria, required this.results, required this.total, required this.savedAt});

  factory CachedSearch.fromJson(Map<String, dynamic> json) => CachedSearch(
        criteria: SearchCriteria.fromJson(json['criteria'] as Map<String, dynamic>? ?? const {}),
        results: ((json['results'] as List?) ?? const [])
            .map((item) => VehicleResult.fromJson(item as Map<String, dynamic>))
            .toList(),
        total: (json['total'] as num?)?.toInt() ?? 0,
        savedAt: DateTime.parse(json['savedAt'] as String),
      );

  final SearchCriteria criteria;
  final List<VehicleResult> results;
  final int total;
  final DateTime savedAt;

  Map<String, dynamic> toJson() => {
        'criteria': criteria.toJson(),
        'results': [for (final result in results) result.toJson()],
        'total': total,
        'savedAt': savedAt.toUtc().toIso8601String(),
      };
}

/// Offline copies of MFC-04. The comparison list and the location consent
/// belong to the device (visitors included); favourites carry the user id so
/// a shared phone never mixes two accounts.
abstract interface class SearchLocalStore {
  CachedSearch? readLastSearch();

  Future<void> writeLastSearch(CachedSearch search);

  List<String> readCompareIds();

  Future<void> writeCompareIds(List<String> ids);

  Set<String>? readFavoriteIds(String userId);

  Future<void> writeFavoriteIds(String userId, Set<String> ids);

  List<FavoriteEntry>? readFavorites(String userId);

  Future<void> writeFavorites(String userId, List<FavoriteEntry> favorites);

  List<FavoriteChange> readPendingFavorites(String userId);

  Future<void> writePendingFavorites(String userId, List<FavoriteChange> changes);

  CatalogVehicle? readVehicle(String id);

  Future<void> writeVehicle(CatalogVehicle vehicle);

  /// A visitor accepted to share the position (signed-in users use the
  /// `gpsAllowed` setting of their account).
  bool readLocationConsent();

  Future<void> writeLocationConsent(bool allowed);
}

class HiveSearchLocalStore implements SearchLocalStore {
  HiveSearchLocalStore(this._box);

  static const boxName = 'search';

  /// Vehicle sheets kept for offline reading.
  static const maxVehicles = 20;

  final Box<String> _box;

  @override
  CachedSearch? readLastSearch() => _readMap('lastSearch', CachedSearch.fromJson);

  @override
  Future<void> writeLastSearch(CachedSearch search) => _write('lastSearch', search.toJson());

  @override
  List<String> readCompareIds() => _strings(_decode('compare')) ?? const [];

  @override
  Future<void> writeCompareIds(List<String> ids) => _write('compare', ids);

  @override
  Set<String>? readFavoriteIds(String userId) => _strings(_decode('favoriteIds:$userId'))?.toSet();

  @override
  Future<void> writeFavoriteIds(String userId, Set<String> ids) => _write('favoriteIds:$userId', ids.toList());

  @override
  List<FavoriteEntry>? readFavorites(String userId) {
    final json = _decode('favorites:$userId');
    if (json is! List) return null;
    return json.whereType<Map<String, dynamic>>().map(FavoriteEntry.fromJson).toList();
  }

  @override
  Future<void> writeFavorites(String userId, List<FavoriteEntry> favorites) =>
      _write('favorites:$userId', [for (final favorite in favorites) favorite.toJson()]);

  @override
  List<FavoriteChange> readPendingFavorites(String userId) {
    final json = _decode('pendingFavorites:$userId');
    if (json is! List) return const [];
    return json.whereType<Map<String, dynamic>>().map(FavoriteChange.fromJson).toList();
  }

  @override
  Future<void> writePendingFavorites(String userId, List<FavoriteChange> changes) =>
      _write('pendingFavorites:$userId', [for (final change in changes) change.toJson()]);

  @override
  CatalogVehicle? readVehicle(String id) {
    final json = _decode('vehicles');
    if (json is! Map<String, dynamic>) return null;
    final vehicle = json[id];
    return vehicle is Map<String, dynamic> ? CatalogVehicle.fromJson(vehicle) : null;
  }

  @override
  Future<void> writeVehicle(CatalogVehicle vehicle) {
    final current = _decode('vehicles');
    final kept = current is Map<String, dynamic> ? ({...current}..remove(vehicle.id)) : <String, dynamic>{};
    final entries = [...kept.entries, MapEntry(vehicle.id, vehicle.toJson())];
    final recent = entries.skip(entries.length > maxVehicles ? entries.length - maxVehicles : 0);
    return _write('vehicles', Map.fromEntries(recent));
  }

  @override
  bool readLocationConsent() => _decode('locationConsent') == true;

  @override
  Future<void> writeLocationConsent(bool allowed) => _write('locationConsent', allowed);

  static List<String>? _strings(Object? json) => json is List ? json.map((item) => item.toString()).toList() : null;

  T? _readMap<T>(String key, T Function(Map<String, dynamic>) parse) {
    final json = _decode(key);
    if (json is! Map<String, dynamic>) return null;
    try {
      return parse(json);
    } on Object {
      return null;
    }
  }

  Future<void> _write(String key, Object json) => _box.put(key, jsonEncode(json));

  Object? _decode(String key) {
    final raw = _box.get(key);
    if (raw == null) return null;
    try {
      return jsonDecode(raw);
    } on FormatException {
      return null;
    }
  }
}

/// In-memory store: the default until `main` opens the Hive box, and the
/// test double.
class MemorySearchLocalStore implements SearchLocalStore {
  CachedSearch? lastSearch;
  List<String> compareIds = [];
  final Map<String, Set<String>> favoriteIds = {};
  final Map<String, List<FavoriteEntry>> favorites = {};
  final Map<String, List<FavoriteChange>> pending = {};
  final Map<String, CatalogVehicle> vehicles = {};
  bool locationConsent = false;

  @override
  CachedSearch? readLastSearch() => lastSearch;

  @override
  Future<void> writeLastSearch(CachedSearch search) async => lastSearch = search;

  @override
  List<String> readCompareIds() => compareIds;

  @override
  Future<void> writeCompareIds(List<String> ids) async => compareIds = ids;

  @override
  Set<String>? readFavoriteIds(String userId) => favoriteIds[userId];

  @override
  Future<void> writeFavoriteIds(String userId, Set<String> ids) async => favoriteIds[userId] = ids;

  @override
  List<FavoriteEntry>? readFavorites(String userId) => favorites[userId];

  @override
  Future<void> writeFavorites(String userId, List<FavoriteEntry> value) async => favorites[userId] = value;

  @override
  List<FavoriteChange> readPendingFavorites(String userId) => pending[userId] ?? const [];

  @override
  Future<void> writePendingFavorites(String userId, List<FavoriteChange> changes) async => pending[userId] = changes;

  @override
  CatalogVehicle? readVehicle(String id) => vehicles[id];

  @override
  Future<void> writeVehicle(CatalogVehicle vehicle) async => vehicles[vehicle.id] = vehicle;

  @override
  bool readLocationConsent() => locationConsent;

  @override
  Future<void> writeLocationConsent(bool allowed) async => locationConsent = allowed;
}

/// Overridden in `main` with the Hive store once the box is open.
final searchLocalStoreProvider = Provider<SearchLocalStore>((ref) => MemorySearchLocalStore());
