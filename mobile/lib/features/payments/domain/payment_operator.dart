import 'package:flutter/foundation.dart';

/// A Mobile Money operator offered by `GET /payments/operators` (`payments.mobileMoneyOperators`). Equal by [code].
@immutable
class PaymentOperator {
  const PaymentOperator(this.code, this.label);

  static const mtn = PaymentOperator('MTN', 'MTN Mobile Money');
  static const moov = PaymentOperator('MOOV', 'Moov Money');
  static const wave = PaymentOperator('WAVE', 'Wave');

  /// The user's own balance (MFC-06B), offered next to the operators.
  static const wallet = PaymentOperator('WALLET', 'Mon wallet');

  /// The monthly invoice of the company the booking is made for (D-105).
  static const company = PaymentOperator('COMPANY', 'Facturer à l’entreprise');

  /// Typed in the window of the provider: no card number goes through Wayicar.
  static const card = PaymentOperator('CARD', 'Carte bancaire');

  /// A bank account (IBAN) that receives the payouts.
  static const bank = PaymentOperator('BANK', 'Virement bancaire');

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

  /// Confirmed in the operator's app rather than by USSD (Figma 09).
  bool get isApplication => this == wave;

  /// Settled inside Wayicar: no number, no confirmation on the phone.
  bool get isInternal => this == wallet || this == company;

  /// Charged on a Mobile Money number.
  bool get needsPhone => !isInternal && this != card;

  Map<String, String> toJson() => {'code': code, 'label': label};

  @override
  bool operator ==(Object other) => other is PaymentOperator && other.code == code;

  @override
  int get hashCode => code.hashCode;

  @override
  String toString() => 'PaymentOperator($code)';
}
