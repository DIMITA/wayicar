import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../shared/state/offline_guard.dart';
import '../../payments/presentation/wallet_controllers.dart';
import '../data/api_referral_repository.dart';
import '../domain/referral.dart';

/// WF-37: the code to share, the friends, the code of a friend, coupons.
class ReferralController extends AsyncNotifier<ReferralOverview> {
  ReferralRepository get _repository => ref.read(referralRepositoryProvider);

  @override
  Future<ReferralOverview> build() async => switch (await _repository.overview()) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };

  Future<AppFailure?> claim(String code) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await _repository.claim(code.trim());
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(value);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  Future<Result<int>> redeemCoupon(String code) async {
    if (offlineGuard(ref) case final offline?) return Failure(offline);
    final result = await _repository.redeemCoupon(code.trim());
    if (ref.mounted && result is Success) {
      ref
        ..invalidate(walletProvider)
        ..invalidate(walletOperationsProvider);
    }
    return result;
  }
}

final referralProvider = AsyncNotifierProvider.autoDispose<ReferralController, ReferralOverview>(
  ReferralController.new,
);
