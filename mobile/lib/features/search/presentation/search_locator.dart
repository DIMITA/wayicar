import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../settings/presentation/settings_controller.dart';
import '../../vehicles/data/vehicle_location_service.dart';
import '../data/search_local_store.dart';
import '../data/search_providers.dart';
import '../domain/search_criteria.dart';

sealed class LocateOutcome {
  const LocateOutcome();
}

final class Located extends LocateOutcome {
  const Located(this.point);

  final GeoPoint point;
}

/// Ask first, explaining why (MFC-04A: geolocation only with consent).
final class NeedsLocationConsent extends LocateOutcome {
  const NeedsLocationConsent();
}

final class LocationFailed extends LocateOutcome {
  const LocationFailed(this.message);

  final String message;
}

/// « Autour de moi ». A signed-in user's consent is the `gpsAllowed` setting
/// of the account (MFC-01E); a visitor's is kept on the phone.
class SearchLocator {
  SearchLocator(this._ref);

  final Ref _ref;

  bool get _signedIn => _ref.read(isSignedInProvider);

  Future<bool> hasConsent() async {
    if (!_signedIn) return _ref.read(searchLocalStoreProvider).readLocationConsent();
    try {
      return (await _ref.read(settingsControllerProvider.future)).gpsAllowed;
    } on AppFailure {
      return false;
    }
  }

  /// Null when recorded; the failure otherwise (settings not saved).
  Future<AppFailure?> giveConsent() async {
    if (!_signedIn) {
      await _ref.read(searchLocalStoreProvider).writeLocationConsent(true);
      return null;
    }
    try {
      final settings = await _ref.read(settingsControllerProvider.future);
      return _ref.read(settingsControllerProvider.notifier).change(settings.copyWith(gpsAllowed: true));
    } on AppFailure catch (failure) {
      return failure;
    }
  }

  Future<LocateOutcome> locate() async {
    if (!await hasConsent()) return const NeedsLocationConsent();
    try {
      final (latitude, longitude) = await _ref.read(searchPositionServiceProvider).currentPosition();
      return Located(GeoPoint(latitude, longitude));
    } on LocationUnavailable catch (error) {
      return LocationFailed(error.message);
    }
  }
}

final searchLocatorProvider = Provider<SearchLocator>(SearchLocator.new);
