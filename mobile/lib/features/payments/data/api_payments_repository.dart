import 'package:dio/dio.dart';

import '../../../core/network/result.dart';
import '../../../shared/models/paged_result.dart';
import '../../../shared/models/sms_code_ticket.dart';
import '../domain/payment_checkout.dart';
import '../domain/payment_models.dart';
import '../domain/payment_operator.dart';
import '../domain/payments_repository.dart';
import '../../../shared/data/file_download.dart';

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
  Future<Result<List<PaymentOperator>>> operators() =>
      guardApi(() async => PaymentOperator.listFromJson((await _dio.get('/payments/operators')).data));

  @override
  Future<Result<PaymentCheckout?>> checkout(String paymentId) =>
      _get('/me/payments/checkout/$paymentId', PaymentCheckout.fromJson);

  @override
  Future<Result<CheckoutOutcome>> confirmCheckout(String paymentId, String transactionId) => guardApi(() async {
    final response = await _dio.post(
      '/me/payments/checkout/$paymentId/confirm',
      data: {'transactionId': transactionId},
    );
    return CheckoutOutcome.fromApi(_map(response.data)['outcome']);
  });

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
  Future<Result<PaymentTransactionDetail>> transaction(String id) =>
      _get('/me/payments/transactions/$id', PaymentTransactionDetail.fromJson);

  @override
  Future<Result<BookingFinancials>> bookingFinancials(String bookingId) =>
      _get('/payments/bookings/$bookingId', BookingFinancials.fromJson);

  @override
  Future<Result<PagedResult<Receipt>>> receipts({required int page, required int pageSize}) =>
      _get('/me/receipts', (json) => PagedResult.fromJson(json, Receipt.fromJson), query: _page(page, pageSize));

  @override
  Future<Result<PagedResult<Receipt>>> invoices({required int page, required int pageSize}) =>
      _get('/me/invoices', (json) => PagedResult.fromJson(json, Receipt.fromJson), query: _page(page, pageSize));

  @override
  Future<Result<DownloadedFile>> receiptPdf(String id) =>
      downloadFile(_dio, '/me/receipts/$id/pdf', fallbackName: 'recu-$id.pdf');

  @override
  Future<Result<Receipt>> receipt(String id) => _get('/me/receipts/$id', Receipt.fromJson);

  @override
  Future<Result<PayoutAccount?>> payoutAccount() async {
    final result = await _get<PayoutAccount?>('/me/payout-account', PayoutAccount.fromJson);
    if (result case Failure(:final failure) when failure.code == payoutAccountNotFound) return const Success(null);
    return result;
  }

  @override
  Future<Result<SmsCodeTicket>> requestPayoutAccountCode({required String operator, required String phone}) =>
      guardApi(() async {
        final response = await _dio.post('/me/payout-account/code', data: {'operator': operator, 'phone': phone});
        return SmsCodeTicket.fromJson(_map(response.data));
      });

  @override
  Future<Result<PayoutAccount>> savePayoutAccount(PayoutAccountInput input) => guardApi(() async {
    final response = await _dio.put(
      '/me/payout-account',
      data: {
        'operator': input.operator,
        'phone': input.phone,
        'holderName': input.holderName.trim(),
        'code': input.code,
      },
    );
    return PayoutAccount.fromJson(_map(response.data));
  });

  @override
  Future<Result<PagedResult<Payout>>> payouts({required int page, required int pageSize}) =>
      _get('/me/payouts', (json) => PagedResult.fromJson(json, Payout.fromJson), query: _page(page, pageSize));

  @override
  Future<Result<PayoutOverview>> payoutOverview() => _get('/me/payouts/overview', PayoutOverview.fromJson);

  @override
  Future<Result<Payout>> payout(String id) => _get('/me/payouts/$id', Payout.fromJson);
}
