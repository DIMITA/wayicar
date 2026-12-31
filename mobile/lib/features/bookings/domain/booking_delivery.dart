import 'package:flutter/foundation.dart';
import 'package:latlong2/latlong.dart';

import '../../../shared/models/geo_point.dart';

/// Where the vehicle is delivered (WF-35).
enum DeliveryPlace {
  home('HOME', 'Domicile'),
  airport('AIRPORT', 'Aéroport'),
  other('OTHER', 'Autre lieu');

  const DeliveryPlace(this.apiName, this.label);

  final String apiName;
  final String label;

  static DeliveryPlace fromApi(Object? value) =>
      values.firstWhere((place) => place.apiName == value, orElse: () => other);
}

/// `delivery` of `POST /bookings/quote` and `POST /bookings`.
@immutable
class DeliveryRequest {
  const DeliveryRequest({required this.kind, required this.address, required this.position});

  final DeliveryPlace kind;
  final String address;
  final GeoPoint position;

  Map<String, Object> toJson() => {
    'kind': kind.apiName,
    'address': address.trim(),
    'latitude': position.latitude,
    'longitude': position.longitude,
  };

  @override
  bool operator ==(Object other) =>
      other is DeliveryRequest && other.kind == kind && other.address == address && other.position == position;

  @override
  int get hashCode => Object.hash(kind, address, position);
}

/// Started kilometres from the public position of the vehicle, as the API
/// bills them. Shown while choosing; the quote gives the amount due.
int deliveryDistanceKm(GeoPoint vehicle, GeoPoint place) {
  const distance = Distance(calculator: Haversine());
  final metres = distance(
    LatLng(vehicle.latitude, vehicle.longitude),
    LatLng(place.latitude, place.longitude),
  );
  return (metres / 1000).ceil();
}

enum DeliveryStatus {
  planned('PLANNED', 'Livraison prévue'),
  arrived('ARRIVED', 'Véhicule sur place'),
  received('RECEIVED', 'Véhicule reçu');

  const DeliveryStatus(this.apiName, this.label);

  final String apiName;
  final String label;

  static DeliveryStatus fromApi(Object? value) =>
      values.firstWhere((status) => status.apiName == value, orElse: () => planned);
}

/// `delivery` of a booking.
@immutable
class BookingDelivery {
  const BookingDelivery({
    required this.kind,
    required this.status,
    required this.distanceKm,
    required this.fee,
    this.address,
  });

  static BookingDelivery? maybe(Object? json) => json is Map
      ? BookingDelivery(
          kind: DeliveryPlace.fromApi(json['kind']),
          status: DeliveryStatus.fromApi(json['status']),
          distanceKm: (json['distanceKm'] as num?)?.toInt() ?? 0,
          fee: (json['fee'] as num?)?.toInt() ?? 0,
          address: json['address'] as String?,
        )
      : null;

  final DeliveryPlace kind;
  final DeliveryStatus status;
  final int distanceKm;
  final int fee;

  /// Null for the owner before the payment.
  final String? address;
}
