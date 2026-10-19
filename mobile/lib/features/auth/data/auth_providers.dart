import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/storage/token_storage.dart';
import '../../../shared/data/user_cache.dart';
import '../domain/auth_repository.dart';
import 'api_auth_repository.dart';

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => ApiAuthRepository(
    dio: ref.watch(dioProvider),
    tokens: ref.watch(tokenStorageProvider),
    userCache: ref.watch(userCacheProvider),
  ),
);
