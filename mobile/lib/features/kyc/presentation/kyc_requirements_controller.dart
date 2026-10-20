import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../data/kyc_local_store.dart';
import '../data/kyc_providers.dart';
import '../domain/kyc_requirements.dart';

/// `GET /kyc/requirements`. Never fails: the last requirements read, or the
/// server defaults, stand in while the API is out of reach.
class KycRequirementsController extends AsyncNotifier<KycRequirements> {
  @override
  Future<KycRequirements> build() async {
    final copy = ref.read(kycLocalStoreProvider).readRequirements();
    if (copy != null) {
      unawaited(Future.microtask(_refresh));
      return copy;
    }
    return await _fetch() ?? KycRequirements.defaults;
  }

  Future<void> _refresh() async {
    final fresh = await _fetch();
    if (fresh != null && ref.mounted) state = AsyncData(fresh);
  }

  Future<KycRequirements?> _fetch() async {
    final result = await ref.read(kycRepositoryProvider).requirements();
    if (result case Success(:final value)) {
      unawaited(ref.read(kycLocalStoreProvider).writeRequirements(value));
      return value;
    }
    return null;
  }
}

final kycRequirementsProvider = AsyncNotifierProvider<KycRequirementsController, KycRequirements>(
  KycRequirementsController.new,
);

/// The requirements to apply now: the defaults until the first answer.
final currentKycRequirementsProvider = Provider<KycRequirements>(
  (ref) => ref.watch(kycRequirementsProvider).value ?? KycRequirements.defaults,
);
