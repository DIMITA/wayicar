import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../profile/presentation/current_user_controller.dart';

/// Owner of the local vehicle data. Null until the profile is known.
final vehicleUserIdProvider = Provider<String?>(
  (ref) => ref.watch(currentUserProvider.select((user) => user.value?.id)),
);
