import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../profile/presentation/current_user_controller.dart';
import '../data/kyc_local_store.dart';
import '../data/kyc_providers.dart';
import '../domain/kyc_fields.dart';
import '../domain/kyc_file.dart';
import '../domain/kyc_repository.dart';

/// Owner of the local KYC data (offline copy, draft). Null until the profile
/// is known.
final kycUserIdProvider = Provider<String?>(
  (ref) => ref.watch(currentUserProvider.select((user) => user.value?.id)),
);

/// The KYC file. Shows the offline copy first, then refreshes.
class KycController extends AsyncNotifier<KycFile> {
  KycRepository get _repository => ref.read(kycRepositoryProvider);

  @override
  Future<KycFile> build() async {
    final userId = ref.watch(kycUserIdProvider);
    final cached = userId == null ? null : ref.read(kycLocalStoreProvider).readFile(userId);
    if (cached != null) {
      unawaited(Future.microtask(refresh));
      return cached;
    }
    return switch (await _repository.fetch()) {
      Success(:final value) => _remember(value),
      Failure(:final failure) => throw failure,
    };
  }

  /// Keeps the current (possibly offline) file when the network is down.
  Future<AppFailure?> refresh() => _apply(_repository.fetch());

  Future<AppFailure?> submit() => _apply(_repository.submit(), statusMayChange: true);

  Future<AppFailure?> appeal(String message) async {
    final rejection = validateAppealMessage(message);
    if (rejection != null) return AppFailure(code: 'VALIDATION_FAILED', message: rejection);
    return _apply(_repository.appeal(message.trim()), statusMayChange: true);
  }

  Future<AppFailure?> _apply(Future<Result<KycFile>> call, {bool statusMayChange = false}) async {
    final result = await call;
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(_remember(value));
        if (statusMayChange) unawaited(ref.read(currentUserProvider.notifier).refresh());
        return null;
      case Failure(:final failure):
        // The file changed on the server (incomplete, locked, status changed).
        if (statusMayChange && !failure.isNetwork) unawaited(refresh());
        return failure;
    }
  }

  KycFile _remember(KycFile file) {
    final userId = ref.read(kycUserIdProvider);
    if (userId != null) unawaited(ref.read(kycLocalStoreProvider).writeFile(userId, file));
    return file;
  }
}

final kycControllerProvider = AsyncNotifierProvider<KycController, KycFile>(KycController.new);
