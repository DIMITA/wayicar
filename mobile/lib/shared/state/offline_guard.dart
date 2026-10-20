import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/app_failure.dart';
import '../../core/network/connectivity.dart';

/// Paying, accepting or cancelling changes money and calendars: such an
/// action is never queued silently, it waits for the network.
const offlineActionFailure = AppFailure(
  code: 'OFFLINE_ACTION',
  message: 'Cette action nécessite une connexion Internet. Reconnectez-vous puis réessayez.',
);

/// The failure to return instead of calling the API, or null when online.
AppFailure? offlineGuard(Ref ref) => ref.read(isOfflineProvider) ? offlineActionFailure : null;
