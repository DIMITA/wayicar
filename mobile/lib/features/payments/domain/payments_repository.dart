import 'package:flutter/foundation.dart';

import '../../../core/network/result.dart';
import 'payment_codes.dart';
import 'payment_models.dart';

/// Filters of `GET /me/payments/transactions`. `to` is exclusive.
@immutable
class TransactionQuery {
  const TransactionQuery({this.type, this.from, this.to, this.bookingId});

  final TransactionType? type;
  final DateTime? from;
  final DateTime? to;
  final String? bookingId;
}

/// The user routes of MFC-06 (docs/api/MFC-06.md). Paying a booking stays
/// in `BookingRepository.pay` (MFC-06A starts from the booking).
abstract interface class PaymentsRepository {
  Future<Result<PagedResult<PaymentTransaction>>> transactions(
    TransactionQuery query, {
    required int page,
    required int pageSize,
  });

  Future<Result<BookingFinancials>> bookingFinancials(String bookingId);

  Future<Result<PagedResult<Receipt>>> receipts({required int page, required int pageSize});

  Future<Result<Receipt>> receipt(String id);

  /// Null when the owner has not given one yet (`PAYOUT_ACCOUNT_NOT_FOUND`).
  Future<Result<PayoutAccount?>> payoutAccount();

  Future<Result<PayoutAccount>> savePayoutAccount(PayoutAccountInput input);

  Future<Result<PagedResult<Payout>>> payouts({required int page, required int pageSize});

  Future<Result<PayoutOverview>> payoutOverview();
}
