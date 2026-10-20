import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/app_failure.dart';
import '../../../core/network/connectivity.dart';
import '../../profile/presentation/current_user_controller.dart';
import '../domain/booking_repository.dart';
import 'api_booking_repository.dart';

final bookingRepositoryProvider = Provider<BookingRepository>(
  (ref) => ApiBookingRepository(dio: ref.watch(dioProvider)),
);

/// Owner of the offline copies. Null until the profile is known.
final bookingUserIdProvider = Provider<String?>(
  (ref) => ref.watch(currentUserProvider.select((user) => user.value?.id)),
);

/// Paying, accepting or cancelling changes money and calendars: such an
/// action is never queued silently, it waits for the network.
const offlineActionFailure = AppFailure(
  code: 'OFFLINE_ACTION',
  message: 'Cette action nécessite une connexion Internet. Reconnectez-vous puis réessayez.',
);

/// The failure to return instead of calling the API, or null when online.
AppFailure? offlineGuard(Ref ref) => ref.read(isOfflineProvider) ? offlineActionFailure : null;
