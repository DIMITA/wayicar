import 'package:flutter/foundation.dart';

import '../../../shared/models/geo_point.dart';
import 'vehicle_codes.dart';

DateTime? parseInstant(Object? value) => value == null ? null : DateTime.tryParse(value.toString());

int? _int(Object? value) => (value as num?)?.toInt();

double? _double(Object? value) => (value as num?)?.toDouble();

List<String> _strings(Object? value) => ((value as List?) ?? const []).map((item) => item.toString()).toList();

String vehicleTitle(String brand, String model, int? year) =>
    [('$brand $model').trim(), ?year?.toString()].join(' · ');

/// An item of GET /me/vehicles.
@immutable
class VehicleSummary {
  const VehicleSummary({
    required this.id,
    required this.status,
    required this.brand,
    required this.model,
    required this.year,
    required this.plateNumber,
    required this.city,
    required this.dailyPrice,
    required this.mainPhotoUrl,
    required this.updatedAt,
    this.raw = const {},
  });

  factory VehicleSummary.fromJson(Map<String, dynamic> json) => VehicleSummary(
        id: json['id'] as String,
        status: VehicleStatus.fromApi(json['status']),
        brand: json['brand'] as String? ?? '',
        model: json['model'] as String? ?? '',
        year: _int(json['year']),
        plateNumber: json['plateNumber'] as String? ?? '',
        city: json['city'] as String?,
        dailyPrice: _int(json['dailyPrice']),
        mainPhotoUrl: json['mainPhotoUrl'] as String?,
        updatedAt: parseInstant(json['updatedAt']),
        raw: Map.unmodifiable(json),
      );

  final String id;
  final VehicleStatus status;
  final String brand;
  final String model;
  final int? year;
  final String plateNumber;
  final String? city;
  final int? dailyPrice;
  final String? mainPhotoUrl;
  final DateTime? updatedAt;
  final Map<String, dynamic> raw;

  String get title => vehicleTitle(brand, model, year);

  Map<String, dynamic> toJson() => raw;
}

@immutable
class VehicleDecision {
  const VehicleDecision({required this.code, required this.message, required this.comment});

  factory VehicleDecision.fromJson(Map<String, dynamic> json) => VehicleDecision(
        code: json['code'] as String? ?? '',
        message: json['message'] as String?,
        comment: json['comment'] as String?,
      );

  final String code;

  /// Generic label of the reason.
  final String? message;

  /// Words of the moderator.
  final String? comment;

  /// The listing comes back online once the new document is accepted.
  bool get documentsExpired => code == 'DOCUMENTS_EXPIRED';
}

@immutable
class VehicleOption {
  const VehicleOption({required this.code, required this.price, required this.unit});

  factory VehicleOption.fromJson(Map<String, dynamic> json) => VehicleOption(
        code: json['code'] as String,
        price: _int(json['price']) ?? 0,
        unit: OptionUnit.fromApi(json['unit']),
      );

  final String code;
  final int price;
  final OptionUnit unit;

  VehicleOption copyWith({int? price, OptionUnit? unit}) =>
      VehicleOption(code: code, price: price ?? this.price, unit: unit ?? this.unit);

  Map<String, dynamic> toJson() => {'code': code, 'price': price, 'unit': unit.apiName};

  @override
  bool operator ==(Object other) =>
      other is VehicleOption && other.code == code && other.price == price && other.unit == unit;

  @override
  int get hashCode => Object.hash(code, price, unit);
}

@immutable
class VehicleLocation {
  const VehicleLocation({
    this.countryCode,
    this.city,
    this.locationLabel,
    this.address,
    this.latitude,
    this.longitude,
    this.timezone = 'UTC',
    this.approximate,
  });

  factory VehicleLocation.fromJson(Map<String, dynamic>? json) => VehicleLocation(
        countryCode: json?['countryCode'] as String?,
        city: json?['city'] as String?,
        locationLabel: json?['locationLabel'] as String?,
        address: json?['address'] as String?,
        latitude: _double(json?['latitude']),
        longitude: _double(json?['longitude']),
        timezone: json?['timezone'] as String? ?? 'UTC',
        approximate: _point(json?['approximate']),
      );

  static GeoPoint? _point(Object? value) {
    if (value is! Map) return null;
    final latitude = _double(value['latitude']);
    final longitude = _double(value['longitude']);
    return latitude == null || longitude == null ? null : GeoPoint(latitude, longitude);
  }

  final String? countryCode;
  final String? city;
  final String? locationLabel;
  final String? address;
  final double? latitude;
  final double? longitude;
  final String timezone;

  /// Public position on the search grid (100 m at most), never the exact one.
  final GeoPoint? approximate;

  bool get hasCoordinates => latitude != null && longitude != null;

  /// « Fidjrossè, Cotonou »
  String get shortLabel => [?locationLabel, ?city].where((part) => part.isNotEmpty).join(', ');
}

/// Delivery offered by the owner (WF-35): a radius and a fee in whole XOF.
@immutable
class DeliveryOffer {
  const DeliveryOffer({required this.radiusKm, required this.baseFee, required this.feePerKm});

  static DeliveryOffer? fromJson(Object? json) => json is Map
      ? DeliveryOffer(
          radiusKm: _int(json['radiusKm']) ?? 0,
          baseFee: _int(json['baseFee']) ?? 0,
          feePerKm: _int(json['feePerKm']) ?? 0,
        )
      : null;

  final int radiusKm;
  final int baseFee;
  final int feePerKm;

  Map<String, Object?> toJson() => {'radiusKm': radiusKm, 'baseFee': baseFee, 'feePerKm': feePerKm};
}

@immutable
class VehiclePricing {
  const VehiclePricing({
    this.dailyPrice,
    this.halfDayPrice,
    this.delivery,
    this.weeklyDiscountPercent = 0,
    this.monthlyDiscountPercent = 0,
    this.minRentalDays = 1,
    this.maxRentalDays,
    this.includedKmPerDay,
    this.extraKmPrice,
    this.depositAmount = 0,
  });

  factory VehiclePricing.fromJson(Map<String, dynamic>? json) => VehiclePricing(
        dailyPrice: _int(json?['dailyPrice']),
        halfDayPrice: _int(json?['halfDayPrice']),
        delivery: DeliveryOffer.fromJson(json?['delivery']),
        weeklyDiscountPercent: _int(json?['weeklyDiscountPercent']) ?? 0,
        monthlyDiscountPercent: _int(json?['monthlyDiscountPercent']) ?? 0,
        minRentalDays: _int(json?['minRentalDays']) ?? 1,
        maxRentalDays: _int(json?['maxRentalDays']),
        includedKmPerDay: _int(json?['includedKmPerDay']),
        extraKmPrice: _int(json?['extraKmPrice']),
        depositAmount: _int(json?['depositAmount']) ?? 0,
      );

  final int? dailyPrice;

  /// Null: a short rental is billed as a whole day.
  final int? halfDayPrice;

  /// Null: the owner does not deliver.
  final DeliveryOffer? delivery;
  final int weeklyDiscountPercent;
  final int monthlyDiscountPercent;
  final int minRentalDays;
  final int? maxRentalDays;

  /// Null means unlimited mileage.
  final int? includedKmPerDay;
  final int? extraKmPrice;
  final int depositAmount;
}

@immutable
class VehiclePhoto {
  const VehiclePhoto({
    required this.id,
    required this.url,
    required this.position,
    required this.angle,
    required this.status,
    required this.rejectionReason,
  });

  factory VehiclePhoto.fromJson(Map<String, dynamic> json) => VehiclePhoto(
        id: json['id'] as String,
        url: json['url'] as String?,
        position: _int(json['position']) ?? 0,
        angle: PhotoAngle.fromApi(json['angle']),
        status: PhotoStatus.fromApi(json['status']),
        rejectionReason: json['rejectionReason'] as String?,
      );

  static List<VehiclePhoto> listFromJson(Object? value) =>
      ((value as List?) ?? const []).map((item) => VehiclePhoto.fromJson(item as Map<String, dynamic>)).toList()
        ..sort((a, b) => a.position.compareTo(b.position));

  final String id;

  /// Null for a refused photo: no longer served (MFC-03).
  final String? url;
  final int position;
  final PhotoAngle? angle;
  final PhotoStatus status;
  final String? rejectionReason;

  /// Refused or no longer served: shown as « Photo retirée ».
  bool get isWithdrawn => status == PhotoStatus.rejected || url == null || url!.isEmpty;
}

/// A line of `requiredDocuments`.
@immutable
class RequiredDocument {
  const RequiredDocument({required this.type, required this.validity, required this.documentId, required this.expiryDate});

  factory RequiredDocument.fromJson(Map<String, dynamic> json) => RequiredDocument(
        type: VehicleDocumentType.fromApi(json['type']) ?? VehicleDocumentType.registration,
        validity: DocumentValidity.fromApi(json['validity']),
        documentId: json['documentId'] as String?,
        expiryDate: json['expiryDate'] as String?,
      );

  final VehicleDocumentType type;
  final DocumentValidity validity;
  final String? documentId;
  final String? expiryDate;
}

/// One line of the « what is left to do » list, with the section that fixes it.
@immutable
class ReadinessItem {
  const ReadinessItem(this.label, this.section);

  final String label;
  final VehicleSection section;
}

/// Automatic checks run at submission (`readiness`).
@immutable
class Readiness {
  const Readiness({
    this.ready = false,
    this.missingFields = const [],
    this.technicalIssues = const [],
    this.documentsMissing = const [],
    this.documentsExpired = const [],
    this.documentsRejected = const [],
    this.documentsInReview = const [],
    this.photoCount = 0,
    this.minPhotos = 5,
  });

  factory Readiness.fromJson(Map<String, dynamic>? json) {
    final documents = json?['documents'] as Map<String, dynamic>?;
    final photos = json?['photos'] as Map<String, dynamic>?;
    return Readiness(
      ready: json?['ready'] as bool? ?? false,
      missingFields: _strings(json?['missingFields']),
      technicalIssues: _strings(json?['technicalIssues']),
      documentsMissing: VehicleDocumentType.listFromApi(documents?['missing']),
      documentsExpired: VehicleDocumentType.listFromApi(documents?['expired']),
      documentsRejected: VehicleDocumentType.listFromApi(documents?['rejected']),
      documentsInReview: VehicleDocumentType.listFromApi(documents?['inReview']),
      photoCount: _int(photos?['count']) ?? 0,
      minPhotos: _int(photos?['min']) ?? 5,
    );
  }

  final bool ready;
  final List<String> missingFields;
  final List<String> technicalIssues;
  final List<VehicleDocumentType> documentsMissing;
  final List<VehicleDocumentType> documentsExpired;
  final List<VehicleDocumentType> documentsRejected;
  final List<VehicleDocumentType> documentsInReview;
  final int photoCount;
  final int minPhotos;

  /// What the owner must still do before submitting.
  List<ReadinessItem> get todo => [
        for (final field in missingFields) ReadinessItem(missingFieldInfo(field).$1, missingFieldInfo(field).$2),
        for (final issue in technicalIssues)
          ReadinessItem(technicalIssueInfo(issue).$1, technicalIssueInfo(issue).$2),
        if (photoCount < minPhotos)
          ReadinessItem(_photosToAdd(minPhotos - photoCount), VehicleSection.photos),
        for (final type in documentsMissing) ReadinessItem('${type.label} : à ajouter', VehicleSection.documents),
        for (final type in documentsExpired)
          ReadinessItem('${type.label} : document expiré, à renouveler', VehicleSection.documents),
        for (final type in documentsRejected)
          ReadinessItem('${type.label} : document refusé, à remplacer', VehicleSection.documents),
      ];

  /// Documents waiting for Wayicar: nothing to do but wait.
  List<String> get waiting => [for (final type in documentsInReview) '${type.label} : en analyse'];

  String _photosToAdd(int count) => 'Ajoutez $count photo${count > 1 ? 's' : ''} ($minPhotos minimum)';
}

/// The owner view returned by GET /me/vehicles/:id and most owner routes.
@immutable
class Vehicle {
  const Vehicle({
    required this.id,
    required this.status,
    this.decision,
    required this.brand,
    required this.model,
    this.version,
    this.year,
    required this.plateNumber,
    this.vin,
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
    this.evPlugType,
    this.evChargingKw,
    this.description,
    this.equipment = const [],
    this.options = const [],
    this.location = const VehicleLocation(),
    this.handoverStartTime,
    this.handoverEndTime,
    this.rentalRules,
    this.pricing = const VehiclePricing(),
    this.mainPhotoUrl,
    this.photos = const [],
    this.requiredDocuments = const [],
    this.readiness = const Readiness(),
    this.submittedAt,
    this.publishedAt,
    this.updatedAt,
    this.raw = const {},
  });

  factory Vehicle.fromJson(Map<String, dynamic> json) => Vehicle(
        id: json['id'] as String,
        status: VehicleStatus.fromApi(json['status']),
        decision: json['decision'] is Map<String, dynamic>
            ? VehicleDecision.fromJson(json['decision'] as Map<String, dynamic>)
            : null,
        brand: json['brand'] as String? ?? '',
        model: json['model'] as String? ?? '',
        version: json['version'] as String?,
        year: _int(json['year']),
        plateNumber: json['plateNumber'] as String? ?? '',
        vin: json['vin'] as String?,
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
        evPlugType: json['evPlugType'] as String?,
        evChargingKw: _int(json['evChargingKw']),
        description: json['description'] as String?,
        equipment: _strings(json['equipment']),
        options: ((json['options'] as List?) ?? const [])
            .map((item) => VehicleOption.fromJson(item as Map<String, dynamic>))
            .toList(),
        location: VehicleLocation.fromJson(json['location'] as Map<String, dynamic>?),
        handoverStartTime: json['handoverStartTime'] as String?,
        handoverEndTime: json['handoverEndTime'] as String?,
        rentalRules: json['rentalRules'] as String?,
        pricing: VehiclePricing.fromJson(json['pricing'] as Map<String, dynamic>?),
        mainPhotoUrl: json['mainPhotoUrl'] as String?,
        photos: VehiclePhoto.listFromJson(json['photos']),
        requiredDocuments: ((json['requiredDocuments'] as List?) ?? const [])
            .map((item) => RequiredDocument.fromJson(item as Map<String, dynamic>))
            .toList(),
        readiness: Readiness.fromJson(json['readiness'] as Map<String, dynamic>?),
        submittedAt: parseInstant(json['submittedAt']),
        publishedAt: parseInstant(json['publishedAt']),
        updatedAt: parseInstant(json['updatedAt']),
        raw: Map.unmodifiable(json),
      );

  final String id;
  final VehicleStatus status;
  final VehicleDecision? decision;
  final String brand;
  final String model;
  final String? version;
  final int? year;
  final String plateNumber;
  final String? vin;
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
  final String? evPlugType;
  final int? evChargingKw;
  final String? description;
  final List<String> equipment;
  final List<VehicleOption> options;
  final VehicleLocation location;
  final String? handoverStartTime;
  final String? handoverEndTime;
  final String? rentalRules;
  final VehiclePricing pricing;
  final String? mainPhotoUrl;
  final List<VehiclePhoto> photos;
  final List<RequiredDocument> requiredDocuments;
  final Readiness readiness;
  final DateTime? submittedAt;
  final DateTime? publishedAt;
  final DateTime? updatedAt;

  /// The server payload, kept as is for the offline copy.
  final Map<String, dynamic> raw;

  String get title => vehicleTitle(brand, model, year);

  /// Photos counted for the minimum (in analysis or validated).
  List<VehiclePhoto> get countedPhotos => photos.where((photo) => photo.status.counts).toList();

  /// Verified drivers book without waiting for an answer (MFC-05A).
  bool get instantBooking => raw['instantBooking'] as bool? ?? false;

  Map<String, dynamic> toJson() => raw;

  VehicleSummary toSummary() => VehicleSummary(
        id: id,
        status: status,
        brand: brand,
        model: model,
        year: year,
        plateNumber: plateNumber,
        city: location.city,
        dailyPrice: pricing.dailyPrice,
        mainPhotoUrl: mainPhotoUrl,
        updatedAt: updatedAt,
        raw: {
          'id': id,
          'status': status.apiName,
          'brand': brand,
          'model': model,
          'year': year,
          'plateNumber': plateNumber,
          'city': location.city,
          'dailyPrice': pricing.dailyPrice,
          'mainPhotoUrl': mainPhotoUrl,
          'updatedAt': updatedAt?.toIso8601String(),
        },
      );
}
