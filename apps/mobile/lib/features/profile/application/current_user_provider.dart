import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../data/users_repository.dart';
import '../domain/user_me.dart';

final currentUserProvider = FutureProvider<UserMe>((ref) async {
  return ref.watch(usersRepositoryProvider).getMe();
});
