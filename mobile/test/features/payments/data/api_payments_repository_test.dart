import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/payments/data/api_payments_repository.dart';
import 'package:wayicar/features/payments/domain/payment_codes.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/domain/payments_repository.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../payment_fixtures.dart';

T valueOf<T>(Result<T> result) => (result as Success<T>).value;

void main() {
  late FakeHttpAdapter adapter;
  late ApiPaymentsRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiPaymentsRepository(dio: fakeDio(adapter));
  });

  RequestOptions last() => adapter.requests.last;

  test('reads the history with its filters', () async {
    adapter.enqueueJson(200, pageJson([transactionJson()], total: 41, page: 2));
    final page = valueOf(await repository.transactions(
      TransactionQuery(type: TransactionType.refund, from: DateTime.utc(2026, 9, 20, 10), bookingId: 'b1'),
      page: 2,
      pageSize: 20,
    ));
    expect(page.items.single.amount, 120000);
    expect(page.hasMore, isTrue);
    expect([last().method, last().path], ['GET', '/me/payments/transactions']);
    expect(last().queryParameters, {
      'type': 'REFUND',
      'from': '2026-09-20T10:00:00.000Z',
      'bookingId': 'b1',
      'page': 2,
      'pageSize': 20,
    });
  });

  test('without filter, only the page is sent', () async {
    adapter.enqueueJson(200, pageJson(const []));
    await repository.transactions(const TransactionQuery(), page: 1, pageSize: 20);
    expect(last().queryParameters, {'page': 1, 'pageSize': 20});
  });

  test('reads the financial summary of a booking', () async {
    adapter.enqueueJson(200, ownerFinancialsJson());
    final financials = valueOf(await repository.bookingFinancials('b1'));
    expect(financials.owner!.balance, 26250);
    expect(last().path, '/payments/bookings/b1');
  });

  test('a booking of someone else is not found', () async {
    adapter.enqueueJson(404, {'statusCode': 404, 'code': 'BOOKING_NOT_FOUND', 'message': 'Réservation introuvable.'});
    final result = await repository.bookingFinancials('b9');
    expect((result as Failure).failure.code, 'BOOKING_NOT_FOUND');
  });

  test('lists and reads receipts', () async {
    adapter.enqueueJson(200, pageJson([receiptJson()]));
    final page = valueOf(await repository.receipts(page: 1, pageSize: 20));
    expect(page.items.single.type, ReceiptType.payment);
    expect([last().path, last().queryParameters], ['/me/receipts', {'page': 1, 'pageSize': 20}]);

    adapter.enqueueJson(200, receiptJson(id: 'rc2', number: 'RR-2026-000004', type: 'REFUND_RECEIPT'));
    final receipt = valueOf(await repository.receipt('rc2'));
    expect(receipt.type, ReceiptType.refund);
    expect(last().path, '/me/receipts/rc2');
  });

  group('payout account', () {
    test('is read masked', () async {
      adapter.enqueueJson(200, payoutAccountJson());
      final account = valueOf(await repository.payoutAccount());
      expect(account!.phoneMasked, '+229 01 ** ** 00 02');
      expect(last().path, '/me/payout-account');
    });

    test('none yet is not an error', () async {
      adapter.enqueueJson(404, {
        'statusCode': 404,
        'code': 'PAYOUT_ACCOUNT_NOT_FOUND',
        'message': 'Aucune coordonnée de versement.',
      });
      expect(valueOf(await repository.payoutAccount()), isNull);
    });

    test('another 404 stays a failure', () async {
      adapter.enqueueJson(404, {'statusCode': 404, 'code': 'NOT_FOUND', 'message': 'Introuvable.'});
      expect(await repository.payoutAccount(), isA<Failure<PayoutAccount?>>());
    });

    test('is replaced with a PUT', () async {
      adapter.enqueueJson(200, payoutAccountJson(operator: 'MOOV', holderName: 'Koffi M.'));
      final account = valueOf(await repository.savePayoutAccount(
        const PayoutAccountInput(operator: 'MOOV', phone: '+2290197000002', holderName: '  Koffi M. ', code: '123456'),
      ));
      expect(account.operator, 'MOOV');
      expect([last().method, last().path], ['PUT', '/me/payout-account']);
      expect(last().data, {'operator': 'MOOV', 'phone': '+2290197000002', 'holderName': 'Koffi M.', 'code': '123456'});
    });

    test('asks for the code bound to the new number', () async {
      adapter.enqueueJson(200, {'expiresInSeconds': 600, 'phoneMasked': '+229 01 ** ** 99 99'});
      final ticket = valueOf(await repository.requestPayoutAccountCode(operator: 'MOOV', phone: '+2290197000002'));
      expect(ticket.phoneMasked, '+229 01 ** ** 99 99');
      expect(ticket.expiresIn, const Duration(minutes: 10));
      expect([last().method, last().path], ['POST', '/me/payout-account/code']);
      expect(last().data, {'operator': 'MOOV', 'phone': '+2290197000002'});
    });
  });

  test('reads payouts and their overview', () async {
    adapter.enqueueJson(200, pageJson([payoutJson()]));
    final page = valueOf(await repository.payouts(page: 1, pageSize: 20));
    expect(page.items.single.status, PayoutStatus.paid);
    expect(last().path, '/me/payouts');

    adapter.enqueueJson(200, overviewJson());
    final overview = valueOf(await repository.payoutOverview());
    expect(overview.availableAmount, 52500);
    expect(last().path, '/me/payouts/overview');
  });

  test('a network error becomes a failure', () async {
    adapter.enqueueError(DioExceptionType.connectionError);
    final result = await repository.payoutOverview();
    expect((result as Failure).failure.isNetwork, isTrue);
  });

  test('reads the Mobile Money operators', () async {
    adapter.enqueueJson(200, [
      {'code': 'MTN', 'label': 'MTN Mobile Money'},
      {'code': 'WAVE', 'label': 'Wave'},
    ]);
    final operators = valueOf(await repository.operators());
    expect(operators.map((operator) => operator.code), ['MTN', 'WAVE']);
    expect([last().method, last().path], ['GET', '/payments/operators']);
  });

  test('reads one operation and one payout by id', () async {
    adapter.enqueueJson(200, transactionDetailJson());
    final detail = valueOf(await repository.transaction('t1'));
    expect(detail.transaction.id, 't1');
    expect([last().method, last().path], ['GET', '/me/payments/transactions/t1']);

    adapter.enqueueJson(200, payoutJson());
    final payout = valueOf(await repository.payout('po1'));
    expect(payout.items.single.bookingReference, 'WC-7K3M9QXA');
    expect([last().method, last().path], ['GET', '/me/payouts/po1']);
  });
}
