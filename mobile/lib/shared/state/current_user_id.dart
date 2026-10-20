import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/profile/presentation/current_user_controller.dart';

/// Owner of the offline copies. Null until the profile is known.
final currentUserIdProvider = Provider<String?>(
  (ref) => ref.watch(currentUserProvider.select((user) => user.value?.id)),
);
