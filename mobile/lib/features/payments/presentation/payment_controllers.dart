import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/data/offline_copy_store.dart';
import '../../../shared/models/paged_result.dart';
import '../../../shared/models/sms_code_ticket.dart';
import '../../../shared/state/cached_resource.dart';
import '../../../shared/state/offline_guard.dart';
import '../data/payments_local_store.dart';
import '../data/payments_providers.dart';
import '../domain/payment_models.dart';
import '../domain/payment_rules.dart';
import '../domain/payments_repository.dart';

const paymentsPageSize = 20;

/// The payment screens keep their offline copies in the payments box.
abstract class PaymentsResourceController<T> extends CachedResourceController<T> {
  @override
  OfflineCopyStore get localStore => ref.read(paymentsLocalStoreProvider);
}

abstract class PaymentsPagedController<T> extends PagedController<T> {
  @override
  OfflineCopyStore get localStore => ref.read(paymentsLocalStoreProvider);
}

PaymentsRepository _repository(Ref ref) => ref.read(paymentsRepositoryProvider);

class TransactionFilterController extends Notifier<TransactionFilter> {
  @override
  TransactionFilter build() => const TransactionFilter();

  void set(TransactionFilter filter) => state = filter;
}

final transactionFilterProvider = NotifierProvider<TransactionFilterController, TransactionFilter>(
  TransactionFilterController.new,
);

/// MFC-06F · « Historique des transactions », filtered by type and period.
class TransactionsController extends PaymentsPagedController<PaymentTransaction> {
  TransactionFilter _filter = const TransactionFilter();

  @override
  String get cacheKey => 'transactions:${_filter.key}';

  @override
  PagedState<PaymentTransaction> build() {
    _filter = ref.watch(transactionFilterProvider);
    return super.build();
  }

  @override
  Future<Result<PagedResult<PaymentTransaction>>> fetchPage(int page) => _repository(ref).transactions(
    TransactionQuery(type: _filter.type, from: _filter.period.fromDate(ref.read(clockProvider)())),
    page: page,
    pageSize: paymentsPageSize,
  );

  @override
  PaymentTransaction decodeItem(Map<String, dynamic> json) => PaymentTransaction.fromJson(json);

  @override
  Map<String, dynamic> rawOf(PaymentTransaction item) => item.raw;
}

final transactionsProvider = NotifierProvider.autoDispose<TransactionsController, PagedState<PaymentTransaction>>(
  TransactionsController.new,
);

/// MFC-06G · receipts and statements of the user.
class ReceiptsController extends PaymentsPagedController<Receipt> {
  @override
  String get cacheKey => 'receipts';

  @override
  Future<Result<PagedResult<Receipt>>> fetchPage(int page) =>
      _repository(ref).receipts(page: page, pageSize: paymentsPageSize);

  @override
  Receipt decodeItem(Map<String, dynamic> json) => Receipt.fromJson(json);

  @override
  Map<String, dynamic> rawOf(Receipt item) => item.raw;
}

final receiptsProvider = NotifierProvider.autoDispose<ReceiptsController, PagedState<Receipt>>(ReceiptsController.new);

/// MFC-06G · invoices and credit notes of the user.
class InvoicesController extends ReceiptsController {
  @override
  String get cacheKey => 'invoices';

  @override
  Future<Result<PagedResult<Receipt>>> fetchPage(int page) =>
      _repository(ref).invoices(page: page, pageSize: paymentsPageSize);
}

final invoicesProvider = NotifierProvider.autoDispose<InvoicesController, PagedState<Receipt>>(InvoicesController.new);

/// MFC-06E · payouts of the owner.
class PayoutsController extends PaymentsPagedController<Payout> {
  @override
  String get cacheKey => 'payouts';

  @override
  Future<Result<PagedResult<Payout>>> fetchPage(int page) =>
      _repository(ref).payouts(page: page, pageSize: paymentsPageSize);

  @override
  Payout decodeItem(Map<String, dynamic> json) => Payout.fromJson(json);

  @override
  Map<String, dynamic> rawOf(Payout item) => item.raw;
}

final payoutsProvider = NotifierProvider.autoDispose<PayoutsController, PagedState<Payout>>(PayoutsController.new);

Map<String, dynamic> _json(Object? json) => json as Map<String, dynamic>;

/// `GET /payments/bookings/:id`: collected, refunded, deposit, owner share.
class BookingFinancialsController extends PaymentsResourceController<BookingFinancials> {
  BookingFinancialsController(this.bookingId);

  final String bookingId;

  @override
  String get cacheKey => 'financials:$bookingId';

  @override
  Future<Result<BookingFinancials>> fetch() => _repository(ref).bookingFinancials(bookingId);

  @override
  BookingFinancials decode(Object? json) => BookingFinancials.fromJson(_json(json));

  @override
  Object? encode(BookingFinancials value) => value.raw;
}

final bookingFinancialsProvider = AsyncNotifierProvider.autoDispose
    .family<BookingFinancialsController, Snapshot<BookingFinancials>, String>(BookingFinancialsController.new);

class ReceiptController extends PaymentsResourceController<Receipt> {
  ReceiptController(this.receiptId);

  final String receiptId;

  @override
  String get cacheKey => 'receipt:$receiptId';

  @override
  Future<Result<Receipt>> fetch() => _repository(ref).receipt(receiptId);

  @override
  Receipt decode(Object? json) => Receipt.fromJson(_json(json));

  @override
  Object? encode(Receipt value) => value.raw;
}

final receiptProvider = AsyncNotifierProvider.autoDispose.family<ReceiptController, Snapshot<Receipt>, String>(
  ReceiptController.new,
);

class PayoutOverviewController extends PaymentsResourceController<PayoutOverview> {
  @override
  String get cacheKey => 'overview';

  @override
  Future<Result<PayoutOverview>> fetch() => _repository(ref).payoutOverview();

  @override
  PayoutOverview decode(Object? json) => PayoutOverview.fromJson(_json(json));

  @override
  Object? encode(PayoutOverview value) => value.raw;
}

final payoutOverviewProvider = AsyncNotifierProvider.autoDispose<PayoutOverviewController, Snapshot<PayoutOverview>>(
  PayoutOverviewController.new,
);

/// The Mobile Money number that receives the owner's payouts. Changing it
/// needs the network: never queued (it redirects money).
class PayoutAccountController extends PaymentsResourceController<PayoutAccount?> {
  @override
  String get cacheKey => 'payoutAccount';

  @override
  Future<Result<PayoutAccount?>> fetch() => _repository(ref).payoutAccount();

  @override
  PayoutAccount? decode(Object? json) => json == null ? null : PayoutAccount.fromJson(_json(json));

  @override
  Object? encode(PayoutAccount? value) => value?.raw;

  /// The code that confirms [operator] and [phone]; never queued offline.
  Future<(SmsCodeTicket?, AppFailure?)> requestCode({required String operator, required String phone}) async {
    if (offlineGuard(ref) case final offline?) return (null, offline);
    return switch (await _repository(ref).requestPayoutAccountCode(operator: operator, phone: phone)) {
      Success(:final value) => (value, null),
      Failure(:final failure) => (null, failure),
    };
  }

  Future<AppFailure?> save(PayoutAccountInput input) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await _repository(ref).savePayoutAccount(input);
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        show(value);
        // A held payout may now leave: its blockers changed.
        ref.invalidate(payoutOverviewProvider);
        ref.invalidate(payoutsProvider);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }
}

final payoutAccountProvider = AsyncNotifierProvider.autoDispose<PayoutAccountController, Snapshot<PayoutAccount?>>(
  PayoutAccountController.new,
);

/// One operation of the history, from its id alone (a notification may open
/// it): read from `GET /me/payments/transactions/:id`, kept offline.
class TransactionDetailController extends PaymentsResourceController<PaymentTransactionDetail> {
  TransactionDetailController(this.transactionId);

  final String transactionId;

  @override
  String get cacheKey => 'transaction:$transactionId';

  @override
  Future<Result<PaymentTransactionDetail>> fetch() => _repository(ref).transaction(transactionId);

  @override
  PaymentTransactionDetail decode(Object? json) => PaymentTransactionDetail.fromJson(_json(json));

  @override
  Object? encode(PaymentTransactionDetail value) => value.raw;
}

final transactionDetailProvider = AsyncNotifierProvider.autoDispose
    .family<TransactionDetailController, Snapshot<PaymentTransactionDetail>, String>(TransactionDetailController.new);

/// One payout, from its id alone: `GET /me/payouts/:id`, kept offline.
class PayoutDetailController extends PaymentsResourceController<Payout> {
  PayoutDetailController(this.payoutId);

  final String payoutId;

  @override
  String get cacheKey => 'payout:$payoutId';

  @override
  Future<Result<Payout>> fetch() => _repository(ref).payout(payoutId);

  @override
  Payout decode(Object? json) => Payout.fromJson(_json(json));

  @override
  Object? encode(Payout value) => value.raw;
}

final payoutDetailProvider = AsyncNotifierProvider.autoDispose.family<PayoutDetailController, Snapshot<Payout>, String>(
  PayoutDetailController.new,
);
