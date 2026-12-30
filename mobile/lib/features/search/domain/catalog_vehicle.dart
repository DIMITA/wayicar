import 'package:flutter/foundation.dart';

import '../../bookings/domain/booking.dart';
import '../../vehicles/domain/vehicle.dart';
import '../../vehicles/domain/vehicle_codes.dart';
import '../../vehicles/domain/vehicle_time.dart';

int? _int(Object? value) => (value as num?)?.toInt();

List<String> _strings(Object? value) => ((value as List?) ?? const []).map((item) => item.toString()).toList();

/// The public sheet of GET /vehicles/:id (MFC-03G): no plate, no VIN, no
/// address, no coordinates, no documents.
@immutable
class CatalogVehicle {
  const CatalogVehicle({
    required this.id,
    required this.brand,
    required this.model,
    this.version,
    this.year,
    this.mileageKm,
    this.energy,
    this.transmission,
    this.seats,
    this.doors,
    this.color,
    this.category,
    this.powerHp,
    this.trunkLitres,
    this.evRangeKm,
    this.description,
    this.equipment = const [],
    this.options = const [],
    this.location = const VehicleLocation(),
    this.handoverStartTime,
    this.handoverEndTime,
    this.instantBooking = false,
    this.rentalRules,
    this.pricing = const VehiclePricing(),
    this.cancellation,
    this.photoUrls = const [],
    this.ownerFirstName,
    this.ratingAverage,
    this.ratingCount = 0,
    this.raw = const {},
  });

  factory CatalogVehicle.fromJson(Map<String, dynamic> json) {
    final rating = json['rating'] as Map<String, dynamic>? ?? const {};
    final photos = ((json['photos'] as List?) ?? const [])
        .map((item) => (item as Map<String, dynamic>)['url'] as String?)
        .whereType<String>()
        .where((url) => url.isNotEmpty)
        .toList();
    final main = json['mainPhotoUrl'] as String?;
    final cancellation = json['cancellation'] as Map<String, dynamic>?;
    return CatalogVehicle(
      id: json['id'] as String,
      brand: json['brand'] as String? ?? '',
      model: json['model'] as String? ?? '',
      version: json['version'] as String?,
      year: _int(json['year']),
      mileageKm: _int(json['mileageKm']),
      energy: Energy.fromApi(json['energy']),
      transmission: Transmission.fromApi(json['transmission']),
      seats: _int(json['seats']),
      doors: _int(json['doors']),
      color: json['color'] as String?,
      category: json['category'] as String?,
      powerHp: _int(json['powerHp']),
      trunkLitres: _int(json['trunkLitres']),
      evRangeKm: _int(json['evRangeKm']),
      description: json['description'] as String?,
      equipment: _strings(json['equipment']),
      options: ((json['options'] as List?) ?? const [])
          .map((item) => VehicleOption.fromJson(item as Map<String, dynamic>))
          .toList(),
      location: VehicleLocation.fromJson(json['location'] as Map<String, dynamic>?),
      handoverStartTime: json['handoverStartTime'] as String?,
      handoverEndTime: json['handoverEndTime'] as String?,
      instantBooking: json['instantBooking'] as bool? ?? false,
      rentalRules: json['rentalRules'] as String?,
      pricing: VehiclePricing.fromJson(json['pricing'] as Map<String, dynamic>?),
      cancellation: cancellation == null ? null : CancellationPolicy.fromJson(cancellation),
      photoUrls: photos.isEmpty && main != null && main.isNotEmpty ? [main] : photos,
      ownerFirstName: (json['owner'] as Map<String, dynamic>?)?['firstName'] as String?,
      ratingAverage: (rating['average'] as num?)?.toDouble(),
      ratingCount: _int(rating['count']) ?? 0,
      raw: Map.unmodifiable(json),
    );
  }

  final String id;
  final String brand;
  final String model;
  final String? version;
  final int? year;
  final int? mileageKm;
  final Energy? energy;
  final Transmission? transmission;
  final int? seats;
  final int? doors;
  final String? color;
  final String? category;
  final int? powerHp;
  final int? trunkLitres;
  final int? evRangeKm;
  final String? description;
  final List<String> equipment;
  final List<VehicleOption> options;

  /// City and neighbourhood only.
  final VehicleLocation location;
  final String? handoverStartTime;
  final String? handoverEndTime;
  final bool instantBooking;
  final String? rentalRules;
  final VehiclePricing pricing;

  /// Policy a new booking would freeze.
  final CancellationPolicy? cancellation;
  final List<String> photoUrls;
  final String? ownerFirstName;
  final double? ratingAverage;
  final int ratingCount;
  final Map<String, dynamic> raw;

  String get title => vehicleTitle(brand, model, year);

  Map<String, dynamic> toJson() => raw;
}

/// GET /vehicles/:id/availability: busy periods, without their reason.
@immutable
class PublicAvailability {
  const PublicAvailability({required this.bookable, required this.unavailable});

  factory PublicAvailability.fromJson(Map<String, dynamic> json) => PublicAvailability(
        bookable: json['bookable'] as bool? ?? false,
        unavailable: ((json['unavailable'] as List?) ?? const []).map((item) {
          final period = item as Map<String, dynamic>;
          return Period(parseInstant(period['startAt'])!, parseInstant(period['endAt']));
        }).toList(),
      );

  final bool bookable;
  final List<Period> unavailable;

  /// Local days of [year]/[month] (in [timezone]) touched by a busy period.
  Set<int> busyDays(int year, int month, String timezone) => {
        for (var day = 1; day <= daysInMonth(year, month); day++)
          if (unavailable.any((period) => period.overlaps(
                localMidnightUtc(DateTime(year, month, day), timezone),
                localMidnightUtc(DateTime(year, month, day + 1), timezone),
              )))
            day,
      };
}
