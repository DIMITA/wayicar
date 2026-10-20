import 'package:flutter/foundation.dart';

import '../../../core/utils/fcfa_formatter.dart';
import '../../vehicles/domain/vehicle_codes.dart';
import '../../vehicles/domain/vehicle_records.dart';
import 'catalog_vehicle.dart';
import 'search_results.dart';

/// One column of GET /search/compare.
@immutable
class ComparisonItem {
  const ComparisonItem({
    required this.id,
    required this.listed,
    required this.bookable,
    this.unavailableReasons = const [],
    this.quote,
    this.distanceKm,
    this.vehicle,
  });

  factory ComparisonItem.fromJson(Map<String, dynamic> json) => ComparisonItem(
        id: json['id'] as String,
        listed: json['listed'] as bool? ?? false,
        bookable: json['bookable'] as bool? ?? false,
        unavailableReasons:
            ((json['unavailableReasons'] as List?) ?? const []).map((reason) => reason.toString()).toList(),
        quote: json['quote'] is Map<String, dynamic>
            ? VehicleQuote.fromJson(json['quote'] as Map<String, dynamic>)
            : null,
        distanceKm: (json['distanceKm'] as num?)?.toDouble(),
        vehicle: json['vehicle'] is Map<String, dynamic>
            ? CatalogVehicle.fromJson(json['vehicle'] as Map<String, dynamic>)
            : null,
      );

  final String id;

  /// False: no longer online (or unknown id), without data.
  final bool listed;
  final bool bookable;
  final List<String> unavailableReasons;

  /// Null without dates, or when the duration is out of bounds.
  final VehicleQuote? quote;
  final double? distanceKm;
  final CatalogVehicle? vehicle;
}

@immutable
class Comparison {
  const Comparison({required this.items, required this.differences, this.periodDays});

  factory Comparison.fromJson(Map<String, dynamic> json) => Comparison(
        periodDays: ((json['period'] as Map<String, dynamic>?)?['days'] as num?)?.toInt(),
        items: ((json['items'] as List?) ?? const [])
            .map((item) => ComparisonItem.fromJson(item as Map<String, dynamic>))
            .toList(),
        differences: ((json['differences'] as List?) ?? const []).map((code) => code.toString()).toSet(),
      );

  final int? periodDays;
  final List<ComparisonItem> items;

  /// Criteria codes whose value differs between the listed vehicles.
  final Set<String> differences;

  bool differs(CompareCriterion criterion) => differences.contains(criterion.apiName);
}

const _none = '—';

String _amount(int? value) => value == null ? _none : formatFcfa(value);

String _number(num? value, String unit) => value == null ? _none : '$value $unit';

String _codes(List<String> codes, String Function(String) label) =>
    codes.isEmpty ? _none : codes.map(label).join(', ');

/// Rows of the comparison table, in the order of MFC-04E §4, with the codes
/// of `differences`.
enum CompareCriterion {
  dailyPrice('dailyPrice', 'Prix par jour'),
  totalAmount('totalAmount', 'Total pour la période'),
  brand('brand', 'Marque'),
  model('model', 'Modèle'),
  year('year', 'Année'),
  category('category', 'Catégorie'),
  transmission('transmission', 'Boîte de vitesses'),
  energy('energy', 'Énergie'),
  evRangeKm('evRangeKm', 'Autonomie'),
  seats('seats', 'Places'),
  trunkLitres('trunkLitres', 'Coffre'),
  includedKmPerDay('includedKmPerDay', 'Kilométrage inclus par jour'),
  equipment('equipment', 'Équipements'),
  options('options', 'Options'),
  city('city', 'Ville'),
  distanceKm('distanceKm', 'Distance'),
  ratingAverage('ratingAverage', 'Note moyenne'),
  ratingCount('ratingCount', 'Nombre d’avis'),
  instantBooking('instantBooking', 'Réservation instantanée');

  const CompareCriterion(this.apiName, this.label);

  final String apiName;
  final String label;

  String valueOf(ComparisonItem item) {
    final vehicle = item.vehicle;
    if (vehicle == null) return _none;
    return switch (this) {
      dailyPrice => _amount(vehicle.pricing.dailyPrice),
      totalAmount => _amount(item.quote?.totalAmount),
      brand => vehicle.brand,
      model => vehicle.model,
      year => vehicle.year?.toString() ?? _none,
      category => vehicle.category == null ? _none : categoryLabel(vehicle.category!),
      transmission => vehicle.transmission?.label ?? _none,
      energy => vehicle.energy?.label ?? _none,
      evRangeKm => _number(vehicle.evRangeKm, 'km'),
      seats => vehicle.seats?.toString() ?? _none,
      trunkLitres => _number(vehicle.trunkLitres, 'L'),
      includedKmPerDay =>
        vehicle.pricing.includedKmPerDay == null ? 'Illimité' : '${vehicle.pricing.includedKmPerDay} km',
      equipment => _codes(vehicle.equipment, equipmentLabel),
      options => _codes([for (final option in vehicle.options) option.code], optionLabel),
      city => vehicle.location.city ?? _none,
      distanceKm => item.distanceKm == null ? _none : formatDistanceKm(item.distanceKm!),
      ratingAverage => vehicle.ratingAverage == null ? 'Pas encore d’avis' : formatRating(vehicle.ratingAverage!),
      ratingCount => '${vehicle.ratingCount}',
      instantBooking => vehicle.instantBooking ? 'Oui' : 'Non',
    };
  }
}
