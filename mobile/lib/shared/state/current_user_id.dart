import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/profile/presentation/current_user_controller.dart';
import 'acting_for.dart';

/// Owner of the offline copies. Null until the profile is known. A manager
/// working on another fleet gets copies of their own: nothing mixes, and
/// every screen reads again when the fleet changes.
final currentUserIdProvider = Provider<String?>((ref) {
  final id = ref.watch(currentUserProvider.select((user) => user.value?.id));
  final owner = ref.watch(actingForProvider)?.ownerId;
  return id == null || owner == null ? id : '$id@$owner';
});
