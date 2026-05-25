import 'package:geolocator/geolocator.dart';

/// Thin port over the bits of `Geolocator` that `CityPicker` uses, so widget
/// tests can swap in a fake that returns immediately instead of ticking real
/// platform timers.
abstract class GeolocationPort {
  Future<LocationPermission> requestPermission();
  Future<Position> getCurrentPosition();
}

class RealGeolocationPort implements GeolocationPort {
  const RealGeolocationPort();
  @override
  Future<LocationPermission> requestPermission() => Geolocator.requestPermission();
  @override
  Future<Position> getCurrentPosition() => Geolocator.getCurrentPosition();
}
