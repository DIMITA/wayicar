import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/payments/domain/iban.dart';
import 'package:wayicar/features/payments/domain/payment_checkout.dart';

void main() {
  test('an IBAN is cleaned, and its key checked', () {
    expect(normalizeIban('fr76 3000 6000-0112 3456 7890 189'), 'FR7630006000011234567890189');
    expect(normalizeIban('FR7630006000011234567890188'), isNull);
    expect(normalizeIban('0197000002'), isNull);
    expect(maskIban('FR7630006000011234567890189'), 'FR76 •••• 0189');
  });

  test('a card payment opened again asks for a card', () {
    Map<String, dynamic> json(String operator) => {
          'paymentId': 'p1',
          'chargeId': 'c1',
          'amount': 1000,
          'operator': operator,
          'sdk': {'publicKey': 'k', 'sandbox': true},
        };
    expect(PaymentCheckout.fromJson(json('CARD'))!.byCard, isTrue);
    expect(PaymentCheckout.fromJson(json('MTN'))!.byCard, isFalse);
  });
}
