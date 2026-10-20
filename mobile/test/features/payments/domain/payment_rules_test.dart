import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/payments/domain/payment_codes.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/domain/payment_rules.dart';

import '../payment_fixtures.dart';

void main() {
  group('signed amount', () {
    test('a charge is money out, the rest money in', () {
      expect(signedAmountLabel(TransactionType.charge, 120000), '−${formatFcfa(120000)}');
      expect(signedAmountLabel(TransactionType.refund, 35000), '+${formatFcfa(35000)}');
      expect(signedAmountLabel(TransactionType.payout, 52500), '+${formatFcfa(52500)}');
    });
  });

  group('phone masking', () {
    test('mirrors the API (RG-PAY-06)', () {
      expect(maskPhoneNumber('+2290197000002'), '+229 01 ** ** 00 02');
      expect(maskPhoneNumber('+22997000002'), '+229 97 ** ** 00 02');
    });

    test('an unexpected format still hides the middle', () {
      expect(maskPhoneNumber('+12'), '+12 ** ** +12');
      expect(maskPhoneNumber('+2291234'), '+229 ** ** 1234');
    });
  });

  group('deposit outcome', () {
    DepositBalance deposit({int collected = 50000, int released = 0, int retained = 0, int held = 0}) =>
        DepositBalance(collected: collected, released: released, retained: retained, held: held);

    test('none collected', () => expect(depositOutcomeLabel(deposit(collected: 0)), isNull));
    test('held in escrow', () {
      expect(depositOutcomeLabel(deposit(held: 50000)), 'Conservée en séquestre jusqu’à la fin de la location');
    });
    test('released', () => expect(depositOutcomeLabel(deposit(released: 50000)), 'Restituée'));
    test('partly retained', () {
      expect(depositOutcomeLabel(deposit(released: 30000, retained: 20000)), 'Retenue en partie après litige');
    });
    test('fully retained', () => expect(depositOutcomeLabel(deposit(retained: 50000)), 'Retenue après litige'));
  });

  group('transaction period', () {
    final now = DateTime.utc(2026, 10, 20, 10);

    test('« Toutes les dates » sends no bound', () => expect(TransactionPeriod.all.fromDate(now), isNull));
    test('last 30 days', () => expect(TransactionPeriod.last30Days.fromDate(now), DateTime.utc(2026, 9, 20, 10)));
    test('last 12 months', () => expect(TransactionPeriod.last12Months.fromDate(now), DateTime.utc(2025, 10, 20, 10)));
  });

  test('a filter has a stable cache key', () {
    expect(const TransactionFilter().key, 'ALL:all');
    expect(const TransactionFilter(type: TransactionType.payout, period: TransactionPeriod.last30Days).key,
        'PAYOUT:last30Days');
  });

  group('receipt as text', () {
    test('a payment receipt lists lines, method and references', () {
      final text = receiptAsText(Receipt.fromJson(receiptJson()));
      expect(text, contains('Wayicar'));
      expect(text, contains('Reçu de paiement n° RP-2026-000001'));
      expect(text, contains('Réservation WC-7K3M9QXA'));
      expect(text, contains('Location : ${formatFcfa(70000)}'));
      expect(text, contains('Caution : ${formatFcfa(50000)}'));
      expect(text, contains('Total : ${formatFcfa(120000)}'));
      expect(text, contains('MTN Mobile Money, +229 01 ** ** 00 01'));
      expect(text, contains('Référence de l’opération : FAKE-CH-1'));
    });

    test('a payout statement counts the bookings it covers', () {
      final text = receiptAsText(Receipt.fromJson(receiptJson(
        number: 'JV-2026-000001',
        type: 'PAYOUT_STATEMENT',
        amount: 52500,
        bookingReference: null,
        lines: const [],
        items: [
          {'bookingId': 'b1', 'amount': 40000},
          {'bookingId': 'b2', 'amount': 12500},
        ],
      )));
      expect(text, contains('Justificatif de versement n° JV-2026-000001'));
      expect(text, contains('2 réservations'));
      expect(text, isNot(contains('Réservation WC')));
    });
  });

  test('payout account code failures lead to the right step', () {
    expect(PayoutCodeIssue.fromCode('OTP_INVALID'), PayoutCodeIssue.wrongCode);
    expect(PayoutCodeIssue.fromCode('OTP_EXPIRED'), PayoutCodeIssue.newCodeNeeded);
    expect(PayoutCodeIssue.fromCode('OTP_TOO_MANY_ATTEMPTS'), PayoutCodeIssue.newCodeNeeded);
    expect(PayoutCodeIssue.fromCode('PAYOUT_ACCOUNT_CODE_REQUIRED'), PayoutCodeIssue.newCodeNeeded);
    expect(PayoutCodeIssue.fromCode('PAYOUT_ACCOUNT_PHONE_UNVERIFIED'), PayoutCodeIssue.phoneUnverified);
    expect(PayoutCodeIssue.fromCode('PAYER_PHONE_INVALID'), PayoutCodeIssue.other);
  });
}
