import 'package:flutter/foundation.dart';

/// A Mobile Money operator offered by `GET /payments/operators` (D-030,
/// `payments.mobileMoneyOperators`). Equal by [code].
@immutable
class PaymentOperator {
  const PaymentOperator(this.code, this.label);

  static const mtn = PaymentOperator('MTN', 'MTN Mobile Money');
  static const moov = PaymentOperator('MOOV', 'Moov Money');

  /// Offered when the list was never loaded (first use offline).
  static const fallback = [mtn, moov];

  /// Items without a code are skipped; a code without label shows its code.
  static List<PaymentOperator> listFromJson(Object? json) => [
    if (json is List)
      for (final item in json)
        if (item is Map && item['code'] is String)
          PaymentOperator(item['code'] as String, item['label'] as String? ?? item['code'] as String),
  ];

  final String code;
  final String label;

  Map<String, String> toJson() => {'code': code, 'label': label};

  @override
  bool operator ==(Object other) => other is PaymentOperator && other.code == code;

  @override
  int get hashCode => code.hashCode;

  @override
  String toString() => 'PaymentOperator($code)';
}
