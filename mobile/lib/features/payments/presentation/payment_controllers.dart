import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../bookings/data/booking_providers.dart';
import '../data/payments_local_store.dart';
import '../data/payments_providers.dart';
import '../domain/payment_models.dart';
import '../domain/payment_rules.dart';
import '../domain/payments_repository.dart';

const paymentsPageSize = 20;

/// A value shown on screen; [savedAt] is set while it is the offline copy.
@immutable
class Snapshot<T> {
  const Snapshot(this.value, {this.savedAt});

  final T value;
  final DateTime? savedAt;
}

/// Every payment screen reads the offline copy, then the API, and writes
/// each fresh answer back. Reads only: changes always go through the API.
/// The decoded copy under [key], or null when there is none or it no longer
/// parses.
({V value, DateTime savedAt})? _readCopy<V>(
  Ref ref,
  PaymentsLocalStore store,
  String key,
  V Function(Object? json) decode,
) {
  final userId = ref.read(bookingUserIdProvider);
  final cached = userId == null ? null : store.read(userId, key);
  if (cached == null) return null;
  try {
    return (value: decode(cached.value), savedAt: cached.savedAt);
  } on TypeError {
    // A copy written by an older version of the app: ignored, not fatal.
    return null;
  }
}

void _writeCopy(Ref ref, PaymentsLocalStore store, String key, Object? json) {
  final userId = ref.read(bookingUserIdProvider);
  if (userId == null) return;
  unawaited(store.write(userId, key, json, ref.read(clockProvider)()));
}

/// One resource of the API with its offline copy.
abstract class CachedResourceController<T> extends AsyncNotifier<Snapshot<T>> {
  String get cacheKey;

  /// Where the offline copy lives; other features read the same way.
  @protected
  PaymentsLocalStore get localStore => ref.read(paymentsLocalStoreProvider);

  Future<Result<T>> fetch();

  T decode(Object? json);

  Object? encode(T value);

  @override
  Future<Snapshot<T>> build() async {
    ref.watch(bookingUserIdProvider);
    final copy = _readCopy(ref, localStore, cacheKey, decode);
    if (copy != null) {
      unawaited(Future.microtask(refresh));
      return Snapshot(copy.value, savedAt: copy.savedAt);
    }
    return switch (await fetch()) {
      Success(:final value) => Snapshot(_remember(value)),
      Failure(:final failure) => throw failure,
    };
  }

  /// Keeps what is shown when the network is down.
  Future<AppFailure?> refresh() async {
    final result = await fetch();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        show(value);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  @protected
  void show(T value) => state = AsyncData(Snapshot(_remember(value)));

  T _remember(T value) {
    _writeCopy(ref, localStore, cacheKey, encode(value));
    return value;
  }
}

@immutable
class PagedState<T> {
  const PagedState({
    this.items = const AsyncLoading(),
    this.page = 0,
    this.hasMore = false,
    this.loadingMore = false,
    this.savedAt,
  });

  final AsyncValue<List<T>> items;
  final int page;
  final bool hasMore;
  final bool loadingMore;

  /// Set while the list is the offline copy.
  final DateTime? savedAt;

  PagedState<T> copyWith({
    AsyncValue<List<T>>? items,
    int? page,
    bool? hasMore,
    bool? loadingMore,
    DateTime? Function()? savedAt,
  }) => PagedState(
    items: items ?? this.items,
    page: page ?? this.page,
    hasMore: hasMore ?? this.hasMore,
    loadingMore: loadingMore ?? this.loadingMore,
    savedAt: savedAt == null ? this.savedAt : savedAt(),
  );
}

/// A paged list: its first page is kept for offline reading.
abstract class PagedController<T> extends Notifier<PagedState<T>> {
  String get cacheKey;

  @protected
  PaymentsLocalStore get localStore => ref.read(paymentsLocalStoreProvider);

  Future<Result<PagedResult<T>>> fetchPage(int page);

  T decodeItem(Map<String, dynamic> json);

  Map<String, dynamic> rawOf(T item);

  @override
  PagedState<T> build() {
    ref.watch(bookingUserIdProvider);
    unawaited(Future.microtask(refresh));
    final copy = _readCopy(
      ref,
      localStore,
      cacheKey,
      (json) => (json as List).cast<Map<String, dynamic>>().map(decodeItem).toList(),
    );
    return copy == null ? PagedState<T>() : PagedState<T>(items: AsyncData(copy.value), savedAt: copy.savedAt);
  }

  Future<AppFailure?> refresh() async {
    final key = cacheKey;
    final result = await fetchPage(1);
    if (!ref.mounted || key != cacheKey) return null;
    switch (result) {
      case Success(:final value):
        _writeCopy(ref, localStore, cacheKey, [for (final item in value.items) rawOf(item)]);
        state = PagedState(items: AsyncData(value.items), page: 1, hasMore: value.hasMore);
        return null;
      case Failure(:final failure):
        if (!state.items.hasValue) state = state.copyWith(items: AsyncError(failure, StackTrace.current));
        return failure;
    }
  }

  Future<AppFailure?> loadMore() async {
    final current = state.items.value;
    if (current == null || !state.hasMore || state.loadingMore) return null;
    final key = cacheKey;
    state = state.copyWith(loadingMore: true);
    final result = await fetchPage(state.page + 1);
    if (!ref.mounted || key != cacheKey) return null;
    switch (result) {
      case Success(:final value):
        state = state.copyWith(
          items: AsyncData([...current, ...value.items]),
          page: value.page,
          hasMore: value.hasMore,
          loadingMore: false,
        );
        return null;
      case Failure(:final failure):
        state = state.copyWith(loadingMore: false);
        return failure;
    }
  }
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
class TransactionsController extends PagedController<PaymentTransaction> {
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
class ReceiptsController extends PagedController<Receipt> {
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

/// MFC-06E · payouts of the owner.
class PayoutsController extends PagedController<Payout> {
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
class BookingFinancialsController extends CachedResourceController<BookingFinancials> {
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

class ReceiptController extends CachedResourceController<Receipt> {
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

class PayoutOverviewController extends CachedResourceController<PayoutOverview> {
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
class PayoutAccountController extends CachedResourceController<PayoutAccount?> {
  @override
  String get cacheKey => 'payoutAccount';

  @override
  Future<Result<PayoutAccount?>> fetch() => _repository(ref).payoutAccount();

  @override
  PayoutAccount? decode(Object? json) => json == null ? null : PayoutAccount.fromJson(_json(json));

  @override
  Object? encode(PayoutAccount? value) => value?.raw;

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
