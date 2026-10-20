import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';

void main() {
  test('reads `GET /payments/operators` in the order of the API', () {
    final operators = PaymentOperator.listFromJson([
      {'code': 'MOOV', 'label': 'Moov Money'},
      {'code': 'WAVE', 'label': 'Wave'},
    ]);

    expect(operators.map((operator) => operator.code), ['MOOV', 'WAVE']);
    expect(operators.last.label, 'Wave');
  });

  test('a code without label is shown as its code; a broken item is skipped', () {
    final operators = PaymentOperator.listFromJson([
      {'code': 'ORANGE'},
      {'label': 'Sans code'},
      'MTN',
    ]);

    expect(operators, [const PaymentOperator('ORANGE', 'ORANGE')]);
  });

  test('MTN and Moov are the fallback (D-030) when nothing was ever loaded', () {
    expect(PaymentOperator.fallback, [PaymentOperator.mtn, PaymentOperator.moov]);
    expect(PaymentOperator.mtn.label, 'MTN Mobile Money');
  });

  test('two operators are equal by code', () {
    expect(const PaymentOperator('MTN', 'MTN MoMo'), PaymentOperator.mtn);
  });
}
