import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

/// Thrown with a French message ready to display.
class LocationUnavailable implements Exception {
  const LocationUnavailable(this.message);

  final String message;
}

/// The phone position, used to place the handover point without a map.
abstract interface class VehicleLocationService {
  /// (latitude, longitude). Throws [LocationUnavailable].
  Future<(double, double)> currentPosition();
}

class GeolocatorLocationService implements VehicleLocationService {
  const GeolocatorLocationService({this.deniedMessage = _ownerDeniedMessage});

  static const _ownerDeniedMessage = 'Autorisez l’accès à votre position dans les réglages de votre téléphone, '
      'ou saisissez les coordonnées.';

  /// What to do instead when the permission is refused.
  final String deniedMessage;

  static const _timeLimit = Duration(seconds: 20);

  @override
  Future<(double, double)> currentPosition() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      throw const LocationUnavailable('Activez la localisation de votre téléphone puis réessayez.');
    }
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) permission = await Geolocator.requestPermission();
    if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
      throw LocationUnavailable(deniedMessage);
    }
    try {
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: _timeLimit),
      );
      return (position.latitude, position.longitude);
    } on Exception {
      throw const LocationUnavailable('Position introuvable. Placez-vous à l’extérieur puis réessayez.');
    }
  }
}

final vehicleLocationServiceProvider =
    Provider<VehicleLocationService>((ref) => const GeolocatorLocationService());
