import 'package:flutter/foundation.dart';

import '../../vehicles/domain/vehicle.dart' show vehicleTitle;
import '../../vehicles/domain/vehicle_codes.dart';
import 'search_criteria.dart';

int? _int(Object? value) => (value as num?)?.toInt();

double? _double(Object? value) => (value as num?)?.toDouble();

List<String> _strings(Object? value) => ((value as List?) ?? const []).map((item) => item.toString()).toList();

DateTime? _instant(Object? value) => value == null ? null : DateTime.tryParse(value.toString());

/// « 1,4 km », « 12 km ».
String formatDistanceKm(double km) {
  final rounded = (km * 10).round() / 10;
  final text = rounded == rounded.truncateToDouble() ? rounded.toInt().toString() : rounded.toString();
  return '${text.replaceAll('.', ',')} km';
}

/// « 4,6 »
String formatRating(double average) => average.toStringAsFixed(1).replaceAll('.', ',');

/// `badges` of a result (MFC-04C). « Super Hôte » comes with MFC-10.
enum ListingBadge {
  newListing('NEW', 'Nouveau'),
  instantBooking('INSTANT_BOOKING', 'Instantané'),
  promotion('PROMOTION', 'Promotion');

  const ListingBadge(this.apiName, this.label);

  final String apiName;
  final String label;

  static ListingBadge? fromApi(Object? value) {
    for (final badge in values) {
      if (badge.apiName == value) return badge;
    }
    return null;
  }
}

/// `pricing.period`: the quote of MFC-03E for the requested dates, without
/// options, service fees or deposit.
@immutable
class PeriodPrice {
  const PeriodPrice({required this.days, required this.totalAmount, required this.includedKm});

  factory PeriodPrice.fromJson(Map<String, dynamic> json) => PeriodPrice(
        days: _int(json['days']) ?? 0,
        totalAmount: _int(json['totalAmount']) ?? 0,
        includedKm: _int(json['includedKm']),
      );

  final int days;
  final int totalAmount;

  /// Null: unlimited mileage.
  final int? includedKm;
}

/// A card of GET /search/vehicles. Public position only, never the address.
@immutable
class VehicleResult {
  const VehicleResult({
    required this.id,
    required this.brand,
    required this.model,
    required this.year,
    required this.category,
    required this.transmission,
    required this.energy,
    required this.seats,
    required this.mainPhotoUrl,
    required this.city,
    required this.locationLabel,
    required this.approximate,
    required this.distanceKm,
    required this.dailyPrice,
    required this.period,
    required this.includedKmPerDay,
    required this.instantBooking,
    required this.ratingAverage,
    required this.ratingCount,
    required this.badges,
    required this.favorite,
    this.airConditioned = false,
    this.raw = const {},
  });

  factory VehicleResult.fromJson(Map<String, dynamic> json) {
    final location = json['location'] as Map<String, dynamic>? ?? const {};
    final approximate = location['approximate'] as Map<String, dynamic>?;
    final pricing = json['pricing'] as Map<String, dynamic>? ?? const {};
    final rating = json['rating'] as Map<String, dynamic>? ?? const {};
    final latitude = _double(approximate?['latitude']);
    final longitude = _double(approximate?['longitude']);
    return VehicleResult(
      id: json['id'] as String,
      brand: json['brand'] as String? ?? '',
      model: json['model'] as String? ?? '',
      year: _int(json['year']),
      category: json['category'] as String?,
      transmission: Transmission.fromApi(json['transmission']),
      energy: Energy.fromApi(json['energy']),
      seats: _int(json['seats']),
      mainPhotoUrl: json['mainPhotoUrl'] as String?,
      city: location['city'] as String?,
      locationLabel: location['locationLabel'] as String?,
      approximate: latitude != null && longitude != null ? GeoPoint(latitude, longitude) : null,
      distanceKm: _double(json['distanceKm']),
      dailyPrice: _int(pricing['dailyPrice']) ?? 0,
      period: pricing['period'] is Map<String, dynamic>
          ? PeriodPrice.fromJson(pricing['period'] as Map<String, dynamic>)
          : null,
      includedKmPerDay: _int(json['includedKmPerDay']),
      instantBooking: json['instantBooking'] as bool? ?? false,
      ratingAverage: _double(rating['average']),
      ratingCount: _int(rating['count']) ?? 0,
      badges: _strings(json['badges']).map(ListingBadge.fromApi).whereType<ListingBadge>().toList(),
      favorite: json['favorite'] as bool?,
      airConditioned: _strings(json['equipment']).contains('AIR_CONDITIONING'),
      raw: Map.unmodifiable(json),
    );
  }

  final String id;
  final String brand;
  final String model;
  final int? year;
  final String? category;
  final Transmission? transmission;
  final Energy? energy;
  final int? seats;
  final String? mainPhotoUrl;
  final String? city;
  final String? locationLabel;

  /// Position snapped to the public grid (≈ 100 m).
  final GeoPoint? approximate;

  /// Null without a position.
  final double? distanceKm;
  final int dailyPrice;
  final PeriodPrice? period;

  /// Null: unlimited mileage.
  final int? includedKmPerDay;
  final bool instantBooking;

  /// Null until the first review.
  final double? ratingAverage;
  final int ratingCount;
  final List<ListingBadge> badges;

  /// Null for a visitor.
  final bool? favorite;
  final bool airConditioned;
  final Map<String, dynamic> raw;

  String get title => vehicleTitle(brand, model, year);

  /// Without the year (Figma « Carte véhicule compacte »).
  String get shortTitle => vehicleTitle(brand, model, null);

  String get placeLabel => [?locationLabel, ?city].where((part) => part.isNotEmpty).join(', ');

  /// « Automatique · Essence · 5 places »
  String get specs => [
        ?transmission?.label,
        ?energy?.label,
        if (seats != null) '$seats places',
      ].join(' · ');

  Map<String, dynamic> toJson() => raw;
}

/// `alternatives`: a wider radius when the search found nothing.
@immutable
class SearchAlternatives {
  const SearchAlternatives({required this.radiusKm, required this.results});

  factory SearchAlternatives.fromJson(Map<String, dynamic> json) => SearchAlternatives(
        radiusKm: _double(json['radiusKm']) ?? 0,
        results: _results(json['results']),
      );

  final double radiusKm;
  final List<VehicleResult> results;
}

List<VehicleResult> _results(Object? value) =>
    ((value as List?) ?? const []).map((item) => VehicleResult.fromJson(item as Map<String, dynamic>)).toList();

/// A page of GET /search/vehicles (page-number pagination).
@immutable
class SearchPage {
  const SearchPage({
    required this.page,
    required this.pageSize,
    required this.total,
    required this.results,
    this.radiusKm,
    this.alternatives,
    this.raw = const {},
  });

  factory SearchPage.fromJson(Map<String, dynamic> json) => SearchPage(
        page: _int(json['page']) ?? 1,
        pageSize: _int(json['pageSize']) ?? 20,
        total: _int(json['total']) ?? 0,
        radiusKm: _double(json['radiusKm']),
        results: _results(json['results']),
        alternatives: json['alternatives'] is Map<String, dynamic>
            ? SearchAlternatives.fromJson(json['alternatives'] as Map<String, dynamic>)
            : null,
        raw: Map.unmodifiable(json),
      );

  final int page;
  final int pageSize;
  final int total;
  final double? radiusKm;
  final List<VehicleResult> results;
  final SearchAlternatives? alternatives;
  final Map<String, dynamic> raw;

  /// Ask for `page + 1` while `page × pageSize < total`.
  bool get hasMore => page * pageSize < total;

  bool get isEmpty => total == 0;

  Map<String, dynamic> toJson() => raw;
}

/// GET /search/vehicles/facets: results per filter value, each count applying
/// every other filter.
@immutable
class SearchFacets {
  const SearchFacets(this._counts);

  factory SearchFacets.fromJson(Map<String, dynamic> json) => SearchFacets({
        for (final MapEntry(:key, :value) in json.entries)
          if (value is Map)
            key: {for (final entry in value.entries) entry.key.toString(): _int(entry.value) ?? 0},
      });

  static const empty = SearchFacets({});

  final Map<String, Map<String, int>> _counts;

  /// Zero for a value without result (absent from the payload).
  int count(String filter, String value) => _counts[filter]?[value] ?? 0;

  bool get isEmpty => _counts.isEmpty;
}

@immutable
class MapPoint {
  const MapPoint({required this.id, required this.position, required this.dailyPrice});

  factory MapPoint.fromJson(Map<String, dynamic> json) => MapPoint(
        id: json['id'] as String,
        position: GeoPoint(_double(json['latitude']) ?? 0, _double(json['longitude']) ?? 0),
        dailyPrice: _int(json['dailyPrice']) ?? 0,
      );

  final String id;
  final GeoPoint position;
  final int dailyPrice;
}

/// GET /search/vehicles/map: at most `search.mapMaxPoints`, cheapest first.
@immutable
class MapPoints {
  const MapPoints({required this.total, required this.truncated, required this.points});

  factory MapPoints.fromJson(Map<String, dynamic> json) => MapPoints(
        total: _int(json['total']) ?? 0,
        truncated: json['truncated'] as bool? ?? false,
        points: ((json['points'] as List?) ?? const [])
            .map((item) => MapPoint.fromJson(item as Map<String, dynamic>))
            .toList(),
      );

  static const empty = MapPoints(total: 0, truncated: false, points: []);

  final int total;

  /// More vehicles than shown: invite to zoom.
  final bool truncated;
  final List<MapPoint> points;
}

@immutable
class SavedSearch {
  const SavedSearch({required this.id, required this.name, required this.criteria, required this.createdAt});

  factory SavedSearch.fromJson(Map<String, dynamic> json) => SavedSearch(
        id: json['id'] as String,
        name: json['name'] as String? ?? '',
        criteria: SearchCriteria.fromJson(json['criteria'] as Map<String, dynamic>? ?? const {}),
        createdAt: _instant(json['createdAt']),
      );

  final String id;
  final String name;
  final SearchCriteria criteria;
  final DateTime? createdAt;
}

@immutable
class SearchHistoryEntry {
  const SearchHistoryEntry({required this.id, required this.criteria, required this.searchedAt});

  factory SearchHistoryEntry.fromJson(Map<String, dynamic> json) => SearchHistoryEntry(
        id: json['id'] as String,
        criteria: SearchCriteria.fromJson(json['criteria'] as Map<String, dynamic>? ?? const {}),
        searchedAt: _instant(json['searchedAt']),
      );

  final String id;
  final SearchCriteria criteria;
  final DateTime? searchedAt;
}
