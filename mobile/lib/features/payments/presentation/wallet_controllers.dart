import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../shared/models/paged_result.dart';
import '../../../shared/state/cached_resource.dart';
import '../../../shared/state/offline_guard.dart';
import '../data/payments_providers.dart';
import '../domain/wallet.dart';
import 'payment_controllers.dart';

class WalletController extends PaymentsResourceController<Wallet> {
  @override
  String get cacheKey => 'wallet';

  @override
  Future<Result<Wallet>> fetch() => ref.read(walletRepositoryProvider).wallet();

  @override
  Wallet decode(Object? json) => Wallet.fromJson(json as Map<String, dynamic>);

  @override
  Object? encode(Wallet value) => value.raw;

  Future<AppFailure?> choose({bool? refundToWallet, bool? payoutToWallet}) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await ref
        .read(walletRepositoryProvider)
        .choose(refundToWallet: refundToWallet, payoutToWallet: payoutToWallet);
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        show(value);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  /// Money moved: the balance and the history are read again.
  Future<void> reload() async {
    ref.invalidate(walletOperationsProvider);
    await refresh();
  }
}

final walletProvider = AsyncNotifierProvider.autoDispose<WalletController, Snapshot<Wallet>>(WalletController.new);

class WalletOperationsController extends PaymentsPagedController<WalletOperation> {
  @override
  String get cacheKey => 'wallet-operations';

  @override
  Future<Result<PagedResult<WalletOperation>>> fetchPage(int page) =>
      ref.read(walletRepositoryProvider).operations(page: page, pageSize: paymentsPageSize);

  @override
  WalletOperation decodeItem(Map<String, dynamic> json) => WalletOperation.fromJson(json);

  @override
  Map<String, dynamic> rawOf(WalletOperation item) => item.raw;
}

final walletOperationsProvider =
    NotifierProvider.autoDispose<WalletOperationsController, PagedState<WalletOperation>>(
  WalletOperationsController.new,
);

/// Between two checks of a top-up waiting for the phone of the user.
final topUpPollIntervalProvider = Provider<Duration>((ref) => const Duration(seconds: 5));
