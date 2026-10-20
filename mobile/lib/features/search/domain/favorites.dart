import 'package:flutter/foundation.dart';

import '../../../shared/models/status_tone.dart';
import '../../vehicles/domain/vehicle.dart' show vehicleTitle, parseInstant;

/// `status` of a favourite (MFC-04F §4).
enum FavoriteStatus {
  available('AVAILABLE', 'Disponible', StatusTone.success),
  reserved('RESERVED', 'Réservé', StatusTone.info),
  suspended('SUSPENDED', 'Suspendu', StatusTone.danger),
  unavailable('UNAVAILABLE', 'Indisponible', StatusTone.neutral);

  const FavoriteStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static FavoriteStatus fromApi(Object? value) =>
      values.firstWhere((status) => status.apiName == value, orElse: () => unavailable);
}

/// An item of GET /me/favorites.
@immutable
class FavoriteEntry {
  const FavoriteEntry({
    required this.vehicleId,
    required this.addedAt,
    required this.status,
    required this.brand,
    required this.model,
    required this.year,
    required this.mainPhotoUrl,
    required this.placeLabel,
    required this.dailyPrice,
    required this.ratingAverage,
    required this.ratingCount,
    this.raw = const {},
  });

  factory FavoriteEntry.fromJson(Map<String, dynamic> json) {
    final vehicle = json['vehicle'] as Map<String, dynamic>? ?? const {};
    final location = vehicle['location'] as Map<String, dynamic>? ?? const {};
    final rating = vehicle['rating'] as Map<String, dynamic>? ?? const {};
    return FavoriteEntry(
      vehicleId: json['vehicleId'] as String,
      addedAt: parseInstant(json['addedAt']),
      status: FavoriteStatus.fromApi(json['status']),
      brand: vehicle['brand'] as String? ?? '',
      model: vehicle['model'] as String? ?? '',
      year: (vehicle['year'] as num?)?.toInt(),
      mainPhotoUrl: vehicle['mainPhotoUrl'] as String?,
      placeLabel: [location['locationLabel'], location['city']]
          .whereType<String>()
          .where((part) => part.isNotEmpty)
          .join(', '),
      dailyPrice: ((vehicle['pricing'] as Map<String, dynamic>?)?['dailyPrice'] as num?)?.toInt(),
      ratingAverage: (rating['average'] as num?)?.toDouble(),
      ratingCount: (rating['count'] as num?)?.toInt() ?? 0,
      raw: Map.unmodifiable(json),
    );
  }

  final String vehicleId;
  final DateTime? addedAt;
  final FavoriteStatus status;
  final String brand;
  final String model;
  final int? year;
  final String? mainPhotoUrl;
  final String placeLabel;
  final int? dailyPrice;
  final double? ratingAverage;
  final int ratingCount;
  final Map<String, dynamic> raw;

  String get title => vehicleTitle(brand, model, year);

  Map<String, dynamic> toJson() => raw;
}

/// A favourite change waiting for the network. PUT and DELETE are
/// idempotent: replaying them is always safe.
@immutable
class FavoriteChange {
  const FavoriteChange({required this.vehicleId, required this.favorite});

  factory FavoriteChange.fromJson(Map<String, dynamic> json) =>
      FavoriteChange(vehicleId: json['vehicleId'] as String, favorite: json['favorite'] as bool? ?? true);

  final String vehicleId;

  /// True: PUT (add). False: DELETE (remove).
  final bool favorite;

  Map<String, dynamic> toJson() => {'vehicleId': vehicleId, 'favorite': favorite};

  @override
  bool operator ==(Object other) =>
      other is FavoriteChange && other.vehicleId == vehicleId && other.favorite == favorite;

  @override
  int get hashCode => Object.hash(vehicleId, favorite);
}

/// Keeps only the last wish per vehicle: adding then removing offline sends
/// a single DELETE.
List<FavoriteChange> enqueueFavoriteChange(List<FavoriteChange> queue, FavoriteChange change) => [
      for (final pending in queue)
        if (pending.vehicleId != change.vehicleId) pending,
      change,
    ];
