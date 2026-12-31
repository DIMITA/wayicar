import 'package:flutter/foundation.dart';

import 'payment_operator.dart';

/// `GET /me/payments/checkout/:paymentId`: what the payment window of the
/// provider needs. The key is public.
@immutable
class PaymentCheckout {
  const PaymentCheckout({
    required this.paymentId,
    required this.chargeId,
    required this.amount,
    required this.publicKey,
    required this.sandbox,
    this.byCard = false,
    this.reason = 'Location Wayicar',
  });

  /// Null when the provider asks for the payment on the phone by itself.
  static PaymentCheckout? fromJson(Map<String, dynamic> json, {String reason = 'Location Wayicar'}) {
    final sdk = json['sdk'] as Map<String, dynamic>?;
    if (sdk == null) return null;
    return PaymentCheckout(
      paymentId: json['paymentId'] as String,
      chargeId: json['chargeId'] as String,
      amount: (json['amount'] as num).toInt(),
      publicKey: sdk['publicKey'] as String,
      sandbox: sdk['sandbox'] as bool,
      byCard: json['operator'] == PaymentOperator.card.code,
      reason: reason,
    );
  }

  final String paymentId;

  /// Sent to the provider, which gives it back when the API checks the payment.
  final String chargeId;
  final int amount;
  final String publicKey;
  final bool sandbox;

  /// The window asks for a card instead of a Mobile Money number.
  final bool byCard;

  /// Shown in the payment window.
  final String reason;
}

/// Answer of the API once it has checked the payment with the provider.
enum CheckoutOutcome {
  confirmed,
  pending,
  failed;

  static CheckoutOutcome fromApi(Object? outcome) => switch (outcome) {
        'FAILED' => failed,
        'PENDING' || 'UNVERIFIED' => pending,
        _ => confirmed,
      };
}
