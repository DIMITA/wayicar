import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/data/user_cache.dart';
import '../domain/profile_repository.dart';
import 'api_profile_repository.dart';

final profileRepositoryProvider = Provider<ProfileRepository>(
  (ref) => ApiProfileRepository(dio: ref.watch(dioProvider), cache: ref.watch(userCacheProvider)),
);
