import 'package:flutter/foundation.dart';

import 'vehicle_codes.dart';

/// `limits` of GET /vehicles/catalog (settings `vehicles.*`, MFC-16).
@immutable
class VehicleLimits {
  const VehicleLimits({
    this.minPhotos = 5,
    this.maxPhotos = 20,
    this.photoMaxBytes = 8 * 1024 * 1024,
    this.documentMaxBytes = 8 * 1024 * 1024,
    this.minDailyPrice = 5000,
    this.maxDailyPrice = 500000,
    this.minDepositAmount = 5000,
    this.maxDepositAmount = 1000000,
    this.maxDiscountPercent = 50,
    this.weeklyDiscountMinDays = 7,
    this.monthlyDiscountMinDays = 30,
    this.descriptionMinLength = 30,
    this.calendarHorizonDays = 365,
    this.halfDayMaxHours = 6,
    this.maxDeliveryRadiusKm = 50,
    this.maxDeliveryFee = 50000,
  });

  factory VehicleLimits.fromJson(Map<String, dynamic>? json) {
    int read(String key, int fallback) => (json?[key] as num?)?.toInt() ?? fallback;
    const defaults = VehicleLimits();
    return VehicleLimits(
      minPhotos: read('minPhotos', defaults.minPhotos),
      maxPhotos: read('maxPhotos', defaults.maxPhotos),
      photoMaxBytes: read('photoMaxBytes', defaults.photoMaxBytes),
      documentMaxBytes: read('documentMaxBytes', defaults.documentMaxBytes),
      minDailyPrice: read('minDailyPrice', defaults.minDailyPrice),
      maxDailyPrice: read('maxDailyPrice', defaults.maxDailyPrice),
      minDepositAmount: read('minDepositAmount', defaults.minDepositAmount),
      maxDepositAmount: read('maxDepositAmount', defaults.maxDepositAmount),
      maxDiscountPercent: read('maxDiscountPercent', defaults.maxDiscountPercent),
      weeklyDiscountMinDays: read('weeklyDiscountMinDays', defaults.weeklyDiscountMinDays),
      monthlyDiscountMinDays: read('monthlyDiscountMinDays', defaults.monthlyDiscountMinDays),
      descriptionMinLength: read('descriptionMinLength', defaults.descriptionMinLength),
      calendarHorizonDays: read('calendarHorizonDays', defaults.calendarHorizonDays),
      halfDayMaxHours: read('halfDayMaxHours', defaults.halfDayMaxHours),
      maxDeliveryRadiusKm: read('maxDeliveryRadiusKm', defaults.maxDeliveryRadiusKm),
      maxDeliveryFee: read('maxDeliveryFee', defaults.maxDeliveryFee),
    );
  }

  final int minPhotos;
  final int maxPhotos;
  final int photoMaxBytes;
  final int documentMaxBytes;
  final int minDailyPrice;
  final int maxDailyPrice;
  final int minDepositAmount;
  final int maxDepositAmount;
  final int maxDiscountPercent;
  final int weeklyDiscountMinDays;
  final int monthlyDiscountMinDays;
  final int descriptionMinLength;
  final int calendarHorizonDays;
  final int halfDayMaxHours;
  final int maxDeliveryRadiusKm;

  /// Highest fee at the edge of the zone.
  final int maxDeliveryFee;
}

/// Reference data of GET /vehicles/catalog. Kept as received for the
/// offline copy.
@immutable
class VehicleCatalog {
  const VehicleCatalog({
    required this.categories,
    required this.countries,
    required this.equipment,
    required this.options,
    required this.documentsRequiringExpiry,
    required this.maintenanceTypes,
    required this.limits,
    this.raw = const {},
  });

  factory VehicleCatalog.fromJson(Map<String, dynamic> json) => VehicleCatalog(
        categories: _strings(json['categories']),
        countries: _strings(json['countries']),
        equipment: _groups(json['equipment']),
        options: _groups(json['options']),
        documentsRequiringExpiry: VehicleDocumentType.listFromApi(json['documentsRequiringExpiry']),
        maintenanceTypes: _strings(json['maintenanceTypes']).map(MaintenanceType.fromApi).toSet().toList(),
        limits: VehicleLimits.fromJson(json['limits'] as Map<String, dynamic>?),
        raw: Map.unmodifiable(json),
      );

  final List<String> categories;
  final List<String> countries;

  /// Group (`COMFORT`, `SAFETY`…) → codes.
  final Map<String, List<String>> equipment;

  /// Group (`ACCESSORY`, `SERVICE`) → codes.
  final Map<String, List<String>> options;
  final List<VehicleDocumentType> documentsRequiringExpiry;
  final List<MaintenanceType> maintenanceTypes;
  final VehicleLimits limits;
  final Map<String, dynamic> raw;

  /// Server defaults (docs/api/MFC-03.md): lets the wizard work offline on
  /// first launch. The API stays the judge at submission.
  static final fallback = VehicleCatalog.fromJson(const {
    'categories': ['ECONOMY', 'SEDAN', 'SUV', 'PICKUP', 'MINIVAN', 'VAN', 'PREMIUM'],
    'energies': ['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'LPG'],
    'transmissions': ['MANUAL', 'AUTOMATIC'],
    'countries': ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG'],
    'equipment': {
      'COMFORT': ['AIR_CONDITIONING', 'GPS', 'BLUETOOTH', 'APPLE_CARPLAY', 'ANDROID_AUTO', 'REVERSE_CAMERA'],
      'SAFETY': ['ABS', 'ESP', 'AIRBAGS', 'PARKING_SENSORS'],
    },
    'options': {
      'ACCESSORY': ['CHILD_SEAT', 'ROOF_RACK', 'BIKE_RACK', 'SNOW_CHAINS'],
      'SERVICE': ['ADDITIONAL_DRIVER', 'FULL_TANK', 'PREMIUM_CLEANING'],
    },
    'documentsRequiringExpiry': ['INSURANCE', 'TECHNICAL_INSPECTION'],
    'maintenanceTypes': [
      'PREVENTIVE_MAINTENANCE',
      'CORRECTIVE_MAINTENANCE',
      'BREAKDOWN',
      'ACCIDENT',
      'EXCEPTIONAL_CLEANING',
      'MANUFACTURER_RECALL',
    ],
    'limits': <String, dynamic>{},
  });

  Map<String, dynamic> toJson() => raw;

  /// The administrative immobilisation is reserved to Wayicar.
  List<MaintenanceType> get ownerMaintenanceTypes =>
      maintenanceTypes.where((type) => type != MaintenanceType.administrativeImmobilisation).toList();

  bool requiresExpiry(VehicleDocumentType type) =>
      documentsRequiringExpiry.isEmpty ? type.needsExpiry : documentsRequiringExpiry.contains(type);

  static List<String> _strings(Object? value) =>
      ((value as List?) ?? const []).map((item) => item.toString()).toList();

  static Map<String, List<String>> _groups(Object? value) => {
        for (final MapEntry(:key, :value) in ((value as Map?) ?? const {}).entries)
          key.toString(): _strings(value),
      };
}
