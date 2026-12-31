import '../../../core/network/result.dart';
import '../../../shared/models/paged_result.dart';
import 'wallet.dart';

/// The wallet of the user (docs/api/MFC-06.md, MFC-06B). Every change needs
/// the network: nothing that moves money is queued offline.
abstract interface class WalletRepository {
  Future<Result<Wallet>> wallet();

  Future<Result<PagedResult<WalletOperation>>> operations({required int page, required int pageSize});

  /// Where refunds and payouts go. Null leaves a choice as it is.
  Future<Result<Wallet>> choose({bool? refundToWallet, bool? payoutToWallet});

  Future<Result<WalletTopUp>> topUp({required int amount, required String operator});

  Future<Result<WalletTopUp>> topUpStatus(String id);

  /// The API checks [transactionId] with the provider before crediting.
  Future<Result<WalletTopUp>> confirmTopUp(String id, String transactionId);

  /// Gives the masked number that receives the money.
  Future<Result<String>> withdraw({required int amount, required String operator});
}
