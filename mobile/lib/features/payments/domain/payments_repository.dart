import 'package:flutter/foundation.dart';

import '../../../core/network/result.dart';
import '../../../shared/models/paged_result.dart';
import '../../../shared/models/sms_code_ticket.dart';
import 'payment_checkout.dart';
import 'payment_codes.dart';
import 'payment_models.dart';
import 'payment_operator.dart';
import '../../../shared/data/file_download.dart';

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
  /// `GET /payments/operators`, in the order to offer them.
  Future<Result<List<PaymentOperator>>> operators();

  /// Null when the provider has no payment window.
  Future<Result<PaymentCheckout?>> checkout(String paymentId);

  /// The API checks [transactionId] with the provider before confirming.
  Future<Result<CheckoutOutcome>> confirmCheckout(String paymentId, String transactionId);

  Future<Result<PagedResult<PaymentTransaction>>> transactions(
    TransactionQuery query, {
    required int page,
    required int pageSize,
  });

  /// `GET /me/payments/transactions/:id`.
  Future<Result<PaymentTransactionDetail>> transaction(String id);

  Future<Result<BookingFinancials>> bookingFinancials(String bookingId);

  Future<Result<PagedResult<Receipt>>> receipts({required int page, required int pageSize});

  Future<Result<Receipt>> receipt(String id);

  /// Invoices and credit notes (MFC-06G).
  Future<Result<PagedResult<Receipt>>> invoices({required int page, required int pageSize});

  Future<Result<DownloadedFile>> receiptPdf(String id);

  /// Null when the owner has not given one yet (`PAYOUT_ACCOUNT_NOT_FOUND`).
  Future<Result<PayoutAccount?>> payoutAccount();

  /// Sends a code to the verified phone of the account, bound to [operator]
  /// and [phone] (E.164): a code asked for one number never validates another.
  Future<Result<SmsCodeTicket>> requestPayoutAccountCode({required String operator, required String phone});

  Future<Result<PayoutAccount>> savePayoutAccount(PayoutAccountInput input);

  Future<Result<PagedResult<Payout>>> payouts({required int page, required int pageSize});

  Future<Result<PayoutOverview>> payoutOverview();

  /// `GET /me/payouts/:id`.
  Future<Result<Payout>> payout(String id);
}
