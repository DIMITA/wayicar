import 'package:flutter/foundation.dart';

import '../../../shared/models/geo_point.dart';

export '../../../shared/models/geo_point.dart';

/// `sort` of GET /search/vehicles (MFC-04B §5). « Popularité » waits for the
/// booking counter of MFC-05.
enum SearchSort {
  relevance('RELEVANCE', 'Pertinence'),
  priceAsc('PRICE_ASC', 'Prix croissant'),
  priceDesc('PRICE_DESC', 'Prix décroissant'),
  distance('DISTANCE', 'Distance'),
  rating('RATING', 'Mieux notés'),
  newest('NEWEST', 'Nouveautés');

  const SearchSort(this.apiName, this.label);

  final String apiName;
  final String label;

  /// The API refuses DISTANCE without a position.
  bool get requiresPosition => this == distance;

  static SearchSort fromApi(Object? value) =>
      values.firstWhere((sort) => sort.apiName == value, orElse: () => relevance);
}

/// Visible area of the map (WGS 84).
@immutable
class GeoBounds {
  const GeoBounds({
    required this.minLatitude,
    required this.minLongitude,
    required this.maxLatitude,
    required this.maxLongitude,
  });

  final double minLatitude;
  final double minLongitude;
  final double maxLatitude;
  final double maxLongitude;

  /// `search.mapMaxSpanDegrees`: a wider area is refused (MAP_AREA_TOO_LARGE).
  bool fitsWithin(double maxSpanDegrees) =>
      maxLatitude - minLatitude <= maxSpanDegrees && maxLongitude - minLongitude <= maxSpanDegrees;

  bool contains(GeoPoint point) =>
      point.latitude >= minLatitude &&
      point.latitude <= maxLatitude &&
      point.longitude >= minLongitude &&
      point.longitude <= maxLongitude;

  GeoPoint get center => GeoPoint((minLatitude + maxLatitude) / 2, (minLongitude + maxLongitude) / 2);

  @override
  bool operator ==(Object other) =>
      other is GeoBounds &&
      other.minLatitude == minLatitude &&
      other.minLongitude == minLongitude &&
      other.maxLatitude == maxLatitude &&
      other.maxLongitude == maxLongitude;

  @override
  int get hashCode => Object.hash(minLatitude, minLongitude, maxLatitude, maxLongitude);
}

const _unset = Object();

/// The filters of MFC-04B, exactly those the API accepts (docs/api/MFC-04.md).
/// « Annulation gratuite » is not a filter yet: the API refuses unknown
/// parameters.
@immutable
class SearchFilters {
  const SearchFilters({
    this.minPrice,
    this.maxPrice,
    this.categories = const {},
    this.brand,
    this.model,
    this.transmissions = const {},
    this.energies = const {},
    this.minSeats,
    this.minIncludedKmPerDay,
    this.minRating,
    this.minReviews,
    this.equipment = const {},
    this.instantBooking,
    this.delivery,
  });

  factory SearchFilters.fromJson(Map<String, dynamic> json) => SearchFilters(
        minPrice: _int(json['minPrice']),
        maxPrice: _int(json['maxPrice']),
        categories: _codes(json['categories']),
        brand: _text(json['brand']),
        model: _text(json['model']),
        transmissions: _codes(json['transmissions']),
        energies: _codes(json['energies']),
        minSeats: _int(json['minSeats']),
        minIncludedKmPerDay: _int(json['minIncludedKmPerDay']),
        minRating: _double(json['minRating']),
        minReviews: _int(json['minReviews']),
        equipment: _codes(json['equipment']),
        instantBooking: _bool(json['instantBooking']),
        delivery: _bool(json['delivery']),
      );

  final int? minPrice;
  final int? maxPrice;
  final Set<String> categories;
  final String? brand;
  final String? model;
  final Set<String> transmissions;
  final Set<String> energies;
  final int? minSeats;
  final int? minIncludedKmPerDay;
  final double? minRating;
  final int? minReviews;
  final Set<String> equipment;

  /// Null: no preference.
  final bool? instantBooking;

  /// Only vehicles the owner delivers (WF-35). Null: no preference.
  final bool? delivery;

  /// Number of filter groups in use, for the « Filtres (3) » button.
  int get activeCount => [
        minPrice != null || maxPrice != null,
        categories.isNotEmpty,
        brand != null,
        model != null,
        transmissions.isNotEmpty,
        energies.isNotEmpty,
        minSeats != null,
        minIncludedKmPerDay != null,
        minRating != null,
        minReviews != null,
        equipment.isNotEmpty,
        instantBooking != null,
        delivery != null,
      ].where((active) => active).length;

  bool get isEmpty => activeCount == 0;

  SearchFilters copyWith({
    Object? minPrice = _unset,
    Object? maxPrice = _unset,
    Set<String>? categories,
    Object? brand = _unset,
    Object? model = _unset,
    Set<String>? transmissions,
    Set<String>? energies,
    Object? minSeats = _unset,
    Object? minIncludedKmPerDay = _unset,
    Object? minRating = _unset,
    Object? minReviews = _unset,
    Set<String>? equipment,
    Object? instantBooking = _unset,
    Object? delivery = _unset,
  }) =>
      SearchFilters(
        minPrice: minPrice == _unset ? this.minPrice : minPrice as int?,
        maxPrice: maxPrice == _unset ? this.maxPrice : maxPrice as int?,
        categories: categories ?? this.categories,
        brand: brand == _unset ? this.brand : _text(brand),
        model: model == _unset ? this.model : _text(model),
        transmissions: transmissions ?? this.transmissions,
        energies: energies ?? this.energies,
        minSeats: minSeats == _unset ? this.minSeats : minSeats as int?,
        minIncludedKmPerDay: minIncludedKmPerDay == _unset ? this.minIncludedKmPerDay : minIncludedKmPerDay as int?,
        minRating: minRating == _unset ? this.minRating : minRating as double?,
        minReviews: minReviews == _unset ? this.minReviews : minReviews as int?,
        equipment: equipment ?? this.equipment,
        instantBooking: instantBooking == _unset ? this.instantBooking : instantBooking as bool?,
        delivery: delivery == _unset ? this.delivery : delivery as bool?,
      );

  SearchFilters toggleCategory(String code) => copyWith(categories: _toggle(categories, code));

  SearchFilters toggleTransmission(String code) => copyWith(transmissions: _toggle(transmissions, code));

  SearchFilters toggleEnergy(String code) => copyWith(energies: _toggle(energies, code));

  SearchFilters toggleEquipment(String code) => copyWith(equipment: _toggle(equipment, code));

  /// Query values: lists comma separated, in a stable order.
  Map<String, String> toQuery() => {
        for (final MapEntry(:key, :value) in toJson().entries)
          key: value is List ? value.join(',') : _queryNumber(value),
      };

  /// Saved-search format: lists as arrays, numbers as numbers.
  Map<String, dynamic> toJson() => {
        'minPrice': ?minPrice,
        'maxPrice': ?maxPrice,
        if (categories.isNotEmpty) 'categories': _sorted(categories),
        'brand': ?brand,
        'model': ?model,
        if (transmissions.isNotEmpty) 'transmissions': _sorted(transmissions),
        if (energies.isNotEmpty) 'energies': _sorted(energies),
        'minSeats': ?minSeats,
        'minIncludedKmPerDay': ?minIncludedKmPerDay,
        'minRating': ?minRating,
        'minReviews': ?minReviews,
        if (equipment.isNotEmpty) 'equipment': _sorted(equipment),
        'instantBooking': ?instantBooking,
        'delivery': ?delivery,
      };

  @override
  bool operator ==(Object other) => other is SearchFilters && mapEquals(_comparable(other.toJson()), _comparable(toJson()));

  @override
  int get hashCode => Object.hashAllUnordered(toQuery().entries.map((entry) => Object.hash(entry.key, entry.value)));
}

/// What the renter is looking for: a place (city, position or map area), an
/// optional period, filters and a sort order.
@immutable
class SearchCriteria {
  const SearchCriteria({
    this.city,
    this.position,
    this.bounds,
    this.radiusKm,
    this.startAt,
    this.endAt,
    this.filters = const SearchFilters(),
    this.sort = SearchSort.relevance,
  });

  factory SearchCriteria.fromJson(Map<String, dynamic> json) {
    final latitude = _double(json['latitude']);
    final longitude = _double(json['longitude']);
    final minLatitude = _double(json['minLatitude']);
    final minLongitude = _double(json['minLongitude']);
    final maxLatitude = _double(json['maxLatitude']);
    final maxLongitude = _double(json['maxLongitude']);
    return SearchCriteria(
      city: _text(json['city']),
      position: latitude != null && longitude != null ? GeoPoint(latitude, longitude) : null,
      bounds: minLatitude != null && minLongitude != null && maxLatitude != null && maxLongitude != null
          ? GeoBounds(
              minLatitude: minLatitude,
              minLongitude: minLongitude,
              maxLatitude: maxLatitude,
              maxLongitude: maxLongitude,
            )
          : null,
      radiusKm: _double(json['radiusKm']),
      startAt: DateTime.tryParse(json['startAt']?.toString() ?? '')?.toUtc(),
      endAt: DateTime.tryParse(json['endAt']?.toString() ?? '')?.toUtc(),
      filters: SearchFilters.fromJson(json),
      sort: SearchSort.fromApi(json['sort']),
    );
  }

  final String? city;
  final GeoPoint? position;
  final GeoBounds? bounds;

  /// Null: server default (`search.defaultRadiusKm`).
  final double? radiusKm;
  final DateTime? startAt;
  final DateTime? endAt;
  final SearchFilters filters;
  final SearchSort sort;

  /// The API requires a city, a position or a map area.
  bool get hasLocation => (city?.trim().isNotEmpty ?? false) || position != null || bounds != null;

  bool get hasPeriod => startAt != null && endAt != null;

  /// A radius search (alternatives are proposed for those only).
  bool get isRadiusSearch => position != null && bounds == null;

  String get placeLabel {
    if (bounds != null) return 'Zone de la carte';
    if (city case final city? when city.isNotEmpty) return city;
    if (position != null) return 'Autour de moi';
    return 'Lieu à choisir';
  }

  SearchCriteria _copy({
    Object? city = _unset,
    Object? position = _unset,
    Object? bounds = _unset,
    Object? radiusKm = _unset,
    Object? startAt = _unset,
    Object? endAt = _unset,
    SearchFilters? filters,
    SearchSort? sort,
  }) {
    final next = SearchCriteria(
      city: city == _unset ? this.city : city as String?,
      position: position == _unset ? this.position : position as GeoPoint?,
      bounds: bounds == _unset ? this.bounds : bounds as GeoBounds?,
      radiusKm: radiusKm == _unset ? this.radiusKm : radiusKm as double?,
      startAt: startAt == _unset ? this.startAt : startAt as DateTime?,
      endAt: endAt == _unset ? this.endAt : endAt as DateTime?,
      filters: filters ?? this.filters,
      sort: sort ?? this.sort,
    );
    return next.sort.requiresPosition && next.position == null ? next._copy(sort: SearchSort.relevance) : next;
  }

  /// A typed place: the position and the map area no longer apply.
  SearchCriteria withCity(String city) =>
      _copy(city: _text(city), position: null, bounds: null, radiusKm: null);

  /// « Autour de moi »: replaces the city.
  SearchCriteria withPosition(GeoPoint position, {double? radiusKm}) =>
      _copy(position: position, city: null, bounds: null, radiusKm: radiusKm);

  /// The map area replaces the radius; the position stays for the distance.
  SearchCriteria withBounds(GeoBounds bounds) => _copy(bounds: bounds, city: null, radiusKm: null);

  SearchCriteria withoutBounds() => _copy(bounds: null);

  SearchCriteria withPeriod(DateTime startAt, DateTime endAt) => _copy(startAt: startAt.toUtc(), endAt: endAt.toUtc());

  SearchCriteria withoutPeriod() => _copy(startAt: null, endAt: null);

  SearchCriteria withFilters(SearchFilters filters) => _copy(filters: filters);

  SearchCriteria withSort(SearchSort sort) => _copy(sort: sort);

  /// Parameters of GET /search/vehicles, /map and /facets (without paging).
  Map<String, String> toQuery() => {
        for (final MapEntry(:key, :value) in toJson().entries)
          key: value is List ? value.join(',') : _queryNumber(value),
        if (city case final city? when city.isNotEmpty) 'city': _cityOf(city),
      };

  /// `criteria` of a saved search: every parameter except paging.
  Map<String, dynamic> toJson() => {
        if (city case final city? when city.isNotEmpty) 'city': city,
        if (position case final point?) ...{'latitude': point.latitude, 'longitude': point.longitude},
        if (bounds case final area?) ...{
          'minLatitude': area.minLatitude,
          'minLongitude': area.minLongitude,
          'maxLatitude': area.maxLatitude,
          'maxLongitude': area.maxLongitude,
        },
        if (bounds == null && radiusKm != null) 'radiusKm': radiusKm,
        if (hasPeriod) ...{
          'startAt': startAt!.toUtc().toIso8601String(),
          'endAt': endAt!.toUtc().toIso8601String(),
        },
        ...filters.toJson(),
        if (sort != SearchSort.relevance) 'sort': sort.apiName,
      };

  @override
  bool operator ==(Object other) => other is SearchCriteria && mapEquals(_comparable(other.toJson()), _comparable(toJson()));

  @override
  int get hashCode => Object.hashAllUnordered(toQuery().entries.map((entry) => Object.hash(entry.key, entry.value)));

  @override
  String toString() => 'SearchCriteria(${toQuery()})';
}

Map<String, String> _comparable(Map<String, dynamic> json) => {
      for (final MapEntry(:key, :value) in json.entries) key: value is List ? value.join(',') : _queryNumber(value),
    };

/// « Cotonou, Bénin » → « Cotonou »: the API knows cities only.
String _cityOf(String place) => place.split(',').first.trim();

/// `15.0` → « 15 »: integral values are sent without a decimal part.
String _queryNumber(Object? value) {
  if (value is double && value == value.truncateToDouble()) return value.toInt().toString();
  return value.toString();
}

Set<String> _toggle(Set<String> values, String code) =>
    values.contains(code) ? ({...values}..remove(code)) : {...values, code};

List<String> _sorted(Set<String> values) => values.toList()..sort();

String? _text(Object? value) {
  final text = value?.toString().trim();
  return text == null || text.isEmpty ? null : text;
}

int? _int(Object? value) => switch (value) {
      num() => value.toInt(),
      String() => int.tryParse(value),
      _ => null,
    };

double? _double(Object? value) => switch (value) {
      num() => value.toDouble(),
      String() => double.tryParse(value),
      _ => null,
    };

bool? _bool(Object? value) => switch (value) {
      bool() => value,
      'true' => true,
      'false' => false,
      _ => null,
    };

Set<String> _codes(Object? value) => switch (value) {
      List() => value.map((item) => item.toString()).toSet(),
      String() => value.split(',').map((item) => item.trim()).where((item) => item.isNotEmpty).toSet(),
      _ => const {},
    };
