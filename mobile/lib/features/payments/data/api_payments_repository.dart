import 'package:dio/dio.dart';

import '../../../core/network/result.dart';
import '../domain/payment_models.dart';
import '../domain/payments_repository.dart';

class ApiPaymentsRepository implements PaymentsRepository {
  ApiPaymentsRepository({required this._dio});

  static const payoutAccountNotFound = 'PAYOUT_ACCOUNT_NOT_FOUND';

  final Dio _dio;

  static Map<String, dynamic> _map(Object? data) => data as Map<String, dynamic>;

  static String _iso(DateTime instant) => instant.toUtc().toIso8601String();

  static Map<String, int> _page(int page, int pageSize) => {'page': page, 'pageSize': pageSize};

  Future<Result<T>> _get<T>(String path, T Function(Map<String, dynamic> json) parse, {Map<String, dynamic>? query}) =>
      guardApi(() async => parse(_map((await _dio.get(path, queryParameters: query)).data)));

  @override
  Future<Result<PagedResult<PaymentTransaction>>> transactions(
    TransactionQuery query, {
    required int page,
    required int pageSize,
  }) => _get(
    '/me/payments/transactions',
    (json) => PagedResult.fromJson(json, PaymentTransaction.fromJson),
    query: {
      'type': ?query.type?.apiName,
      if (query.from case final from?) 'from': _iso(from),
      if (query.to case final to?) 'to': _iso(to),
      'bookingId': ?query.bookingId,
      ..._page(page, pageSize),
    },
  );

  @override
  Future<Result<BookingFinancials>> bookingFinancials(String bookingId) =>
      _get('/payments/bookings/$bookingId', BookingFinancials.fromJson);

  @override
  Future<Result<PagedResult<Receipt>>> receipts({required int page, required int pageSize}) =>
      _get('/me/receipts', (json) => PagedResult.fromJson(json, Receipt.fromJson), query: _page(page, pageSize));

  @override
  Future<Result<Receipt>> receipt(String id) => _get('/me/receipts/$id', Receipt.fromJson);

  @override
  Future<Result<PayoutAccount?>> payoutAccount() async {
    final result = await _get<PayoutAccount?>('/me/payout-account', PayoutAccount.fromJson);
    if (result case Failure(:final failure) when failure.code == payoutAccountNotFound) return const Success(null);
    return result;
  }

  @override
  Future<Result<PayoutAccount>> savePayoutAccount(PayoutAccountInput input) => guardApi(() async {
    final response = await _dio.put(
      '/me/payout-account',
      data: {'operator': input.operator, 'phone': input.phone, 'holderName': input.holderName.trim()},
    );
    return PayoutAccount.fromJson(_map(response.data));
  });

  @override
  Future<Result<PagedResult<Payout>>> payouts({required int page, required int pageSize}) =>
      _get('/me/payouts', (json) => PagedResult.fromJson(json, Payout.fromJson), query: _page(page, pageSize));

  @override
  Future<Result<PayoutOverview>> payoutOverview() => _get('/me/payouts/overview', PayoutOverview.fromJson);
}
