import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../auth/presentation/session_controller.dart';
import '../../profile/presentation/current_user_controller.dart';
import '../../vehicles/data/vehicle_location_service.dart';
import '../domain/search_repository.dart';
import 'api_search_repository.dart';

final searchRepositoryProvider = Provider<SearchRepository>(
  (ref) => ApiSearchRepository(dio: ref.watch(dioProvider)),
);

/// « Autour de moi »: the phone position, with a renter-facing message when
/// the permission is refused.
final searchPositionServiceProvider = Provider<VehicleLocationService>(
  (ref) => const GeolocatorLocationService(
    deniedMessage: 'Autorisez l’accès à votre position dans les réglages de votre téléphone, '
        'ou saisissez une ville.',
  ),
);

final isSignedInProvider = Provider<bool>(
  (ref) => ref.watch(sessionControllerProvider) == SessionStatus.authenticated,
);

/// Id of the signed-in user once known; null for a visitor.
final signedInUserIdProvider = Provider<String?>((ref) {
  if (!ref.watch(isSignedInProvider)) return null;
  return ref.watch(currentUserProvider.select((user) => user.value?.id));
});
