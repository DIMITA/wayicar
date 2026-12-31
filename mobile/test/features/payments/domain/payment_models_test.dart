import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/payments/domain/payment_codes.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/shared/models/paged_result.dart';

import '../payment_fixtures.dart';

void main() {
  test('a transaction of the history', () {
    final item = PaymentTransaction.fromJson(transactionJson(type: 'REFUND', status: 'FAILED', state: 'FAILED',
        failureReason: 'Compte indisponible'));
    expect(item.type, TransactionType.refund);
    expect(item.state, TransactionState.failed);
    expect(item.statusLabel, 'Retardé');
    expect(item.bookingReference, 'WC-7K3M9QXA');
    expect(item.failureReason, 'Compte indisponible');
    expect(item.occurredAt, DateTime.utc(2026, 10, 20, 10, 5));
    expect(item.raw['id'], 't1');
  });

  test('a payout of the history has no booking', () {
    final item = PaymentTransaction.fromJson(transactionJson(type: 'PAYOUT', status: 'PAID', bookingId: null,
        bookingReference: null));
    expect(item.bookingId, isNull);
    expect(item.statusLabel, 'Versé');
  });

  test('a page knows whether more follow', () {
    final page = PagedResult.fromJson(pageJson([transactionJson()], total: 21), PaymentTransaction.fromJson);
    expect(page.items, hasLength(1));
    expect(page.hasMore, isTrue);
    expect(PagedResult.fromJson(pageJson([transactionJson()]), PaymentTransaction.fromJson).hasMore, isFalse);
  });

  group('booking financials', () {
    test('the renter sees his charges and refunds, not the owner share', () {
      final financials = BookingFinancials.fromJson(renterFinancialsJson());
      expect(financials.collected.total, 120000);
      expect(financials.refunded.rental, 35000);
      expect(financials.deposit.released, 50000);
      expect(financials.platformCommission, isNull);
      expect(financials.owner, isNull);
      expect(financials.charges!.single.operator, 'MTN');
      expect(financials.charges!.single.statusLabel, 'Payé');
      expect(financials.charges!.single.lines.first.kind, PriceLineKind.rental);
      expect(financials.refunds!.last.kind, TransactionType.depositSettlement);
      expect(financials.refunds!.first.status, RefundStatus.refunded);
    });

    test('the owner sees his share, never the renter payment data', () {
      final financials = BookingFinancials.fromJson(ownerFinancialsJson());
      expect(financials.platformCommission, 8750);
      expect(financials.owner!.balance, 24920);
      expect(financials.owner!.providerFee, 1330);
      expect(financials.charges, isNull);
      expect(financials.refunds, isNull);
    });
  });

  test('a receipt', () {
    final receipt = Receipt.fromJson(receiptJson());
    expect(receipt.type, ReceiptType.payment);
    expect(receipt.number, 'RP-2026-000001');
    expect(receipt.issuedAt, DateTime.utc(2026, 10, 20, 10, 6));
    expect(receipt.bookingReference, 'WC-7K3M9QXA');
    expect(receipt.lines.map((line) => line.amount), [70000, 50000]);
    expect(receipt.operator, 'MTN');
    expect(receipt.items, isEmpty);
  });

  test('a payout account, phone masked only', () {
    final account = PayoutAccount.fromJson(payoutAccountJson());
    expect(account.operator, 'MTN');
    expect(account.phoneMasked, '+229 01 ** ** 00 02');
    expect(account.holderName, 'Koffi Mensah');
    expect(account.updatedAt, DateTime.utc(2026, 10, 19, 8));
  });

  test('a held payout keeps its blockers', () {
    final payout = Payout.fromJson(payoutJson(status: 'HELD', state: 'PENDING', blockers: ['KYC_NOT_VERIFIED']));
    expect(payout.status, PayoutStatus.held);
    expect(payout.blockers, [PayoutBlocker.kycNotVerified]);
    expect(payout.items.single.amount, 52500);
    expect(payout.completedAt, isNull);
  });

  test('the payout overview', () {
    final overview = PayoutOverview.fromJson(overviewJson(
      blockers: ['PAYOUT_ACCOUNT_MISSING'],
      openPayout: payoutJson(status: 'HELD', state: 'PENDING', blockers: ['PAYOUT_ACCOUNT_MISSING']),
      earnings: [
        {'bookingId': 'b1', 'reference': 'WC-1', 'balance': 40000, 'wait': 'PAYOUT_DELAY'},
        {'bookingId': 'b2', 'reference': 'WC-2', 'balance': -5000, 'wait': null},
      ],
    ));
    expect(overview.availableAmount, 52500);
    expect(overview.blockers, [PayoutBlocker.accountMissing]);
    expect(overview.openPayout!.status, PayoutStatus.held);
    expect(overview.earnings.first.wait, 'PAYOUT_DELAY');
    expect(overview.earnings.last.balance, -5000);
  });

  group('operation detail', () {
    test('a charge keeps its lines and its success time', () {
      final detail = PaymentTransactionDetail.fromJson(transactionDetailJson());
      expect(detail.transaction.type, TransactionType.charge);
      expect(detail.lines.map((line) => line.amount), [70000, 50000]);
      expect(detail.completedAt, DateTime.utc(2026, 10, 20, 10, 6));
    });

    test('a refund says why, with a generic label for an unknown reason', () {
      final refund = PaymentTransactionDetail.fromJson(transactionDetailJson(
        type: 'REFUND',
        status: 'REFUNDED',
        details: {'reason': 'CANCELLATION_OWNER', 'lines': [], 'completedAt': '2026-10-21T08:00:00.000Z'},
      ));
      expect(refund.reasonLabel, 'Annulation par le propriétaire');
      expect(refund.completedAt, DateTime.utc(2026, 10, 21, 8));
      expect(refundReasonLabel('SOMETHING_NEW'), 'Remboursement');
      expect(refundReasonLabel('CHANGE_NOT_APPLIED'), 'Modification non appliquée');
    });

    test('a payout lists its bookings by reference; older ones have none', () {
      final payout = PaymentTransactionDetail.fromJson(transactionDetailJson(
        type: 'PAYOUT',
        status: 'PAID',
        details: {
          'items': [
            {'bookingId': 'b1', 'bookingReference': 'WC-1', 'amount': 52500},
            {'bookingId': 'b2', 'amount': -5000},
          ],
        },
      ));
      expect(payout.items.map((item) => item.bookingReference), ['WC-1', null]);
      expect(payout.items.last.amount, -5000);
    });
  });
}
