import 'package:flutter/foundation.dart';

import 'payment_checkout.dart';
import 'payment_codes.dart';

enum WalletStatus {
  active('ACTIVE', 'Actif'),
  suspended('SUSPENDED', 'Suspendu'),
  underReview('UNDER_REVIEW', 'En vérification'),
  closed('CLOSED', 'Fermé'),
  unknown('', 'Indisponible');

  const WalletStatus(this.apiName, this.label);

  final String apiName;
  final String label;

  static WalletStatus fromApi(Object? value) =>
      values.firstWhere((status) => status != unknown && status.apiName == value, orElse: () => unknown);
}

@immutable
class WalletLimits {
  const WalletLimits({required this.minTopUp, required this.maxTopUp, required this.minWithdrawal});

  factory WalletLimits.fromJson(Map<String, dynamic> json) => WalletLimits(
        minTopUp: (json['minTopUpAmount'] as num).toInt(),
        maxTopUp: (json['maxTopUpAmount'] as num).toInt(),
        minWithdrawal: (json['minWithdrawalAmount'] as num).toInt(),
      );

  final int minTopUp;
  final int maxTopUp;
  final int minWithdrawal;
}

/// Money offered by Wayicar (MFC-06D): it pays rentals, it is never withdrawn.
@immutable
class WalletCredit {
  const WalletCredit({required this.remaining, required this.reason, required this.expiresAt});

  factory WalletCredit.fromJson(Map<String, dynamic> json) => WalletCredit(
        remaining: (json['remaining'] as num).toInt(),
        reason: json['reason'] as String,
        expiresAt: json['expiresAt'] == null ? null : DateTime.parse(json['expiresAt'] as String),
      );

  final int remaining;
  final String reason;

  /// Null: no end.
  final DateTime? expiresAt;
}

/// `GET /me/wallet` (MFC-06B).
@immutable
class Wallet {
  const Wallet({
    required this.status,
    required this.statusReason,
    required this.balance,
    required this.withdrawable,
    required this.credits,
    required this.refundToWallet,
    required this.payoutToWallet,
    required this.limits,
    required this.raw,
  });

  factory Wallet.fromJson(Map<String, dynamic> json) => Wallet(
        status: WalletStatus.fromApi(json['status']),
        statusReason: json['statusReason'] as String?,
        balance: (json['balance'] as num).toInt(),
        withdrawable: (json['withdrawable'] as num).toInt(),
        credits: [
          for (final credit in json['credits'] as List<dynamic>)
            WalletCredit.fromJson(credit as Map<String, dynamic>),
        ],
        refundToWallet: json['refundToWallet'] as bool,
        payoutToWallet: json['payoutToWallet'] as bool,
        limits: WalletLimits.fromJson(json['limits'] as Map<String, dynamic>),
        raw: json,
      );

  final WalletStatus status;
  final String? statusReason;
  final int balance;

  /// [balance] without the credits.
  final int withdrawable;
  final List<WalletCredit> credits;
  final bool refundToWallet;
  final bool payoutToWallet;
  final WalletLimits limits;

  /// For the offline copy.
  final Map<String, dynamic> raw;

  bool get isActive => status == WalletStatus.active;

  bool canPay(int amount) => isActive && balance >= amount;
}

const _operationLabels = {
  'WALLET_TOP_UP': 'Rechargement',
  'WALLET_PAYMENT': 'Paiement d’une réservation',
  'WALLET_REFUND': 'Remboursement',
  'WALLET_PAYOUT': 'Versement de vos revenus',
  'WALLET_WITHDRAWAL': 'Retrait',
  'WALLET_WITHDRAWAL_REVERSED': 'Retrait annulé',
  'WALLET_ADJUSTMENT': 'Ajustement par Wayicar',
  'WALLET_CREDIT': 'Avoir accordé par Wayicar',
  'WALLET_CREDIT_EXPIRED': 'Avoir expiré',
};

/// One line of `GET /me/wallet/operations`; [amount] is signed.
@immutable
class WalletOperation {
  const WalletOperation({
    required this.label,
    required this.amount,
    required this.bookingReference,
    required this.createdAt,
    required this.raw,
  });

  factory WalletOperation.fromJson(Map<String, dynamic> json) => WalletOperation(
        label: _operationLabels[json['type']] ?? 'Opération',
        amount: (json['amount'] as num).toInt(),
        bookingReference: json['bookingReference'] as String?,
        createdAt: DateTime.parse(json['createdAt'] as String),
        raw: json,
      );

  final String label;
  final int amount;
  final String? bookingReference;
  final DateTime createdAt;
  final Map<String, dynamic> raw;
}

@immutable
class WalletTopUp {
  const WalletTopUp({required this.id, required this.status, required this.amount, required this.checkout});

  factory WalletTopUp.fromJson(Map<String, dynamic> json) => WalletTopUp(
        id: json['id'] as String,
        status: ChargeStatus.fromApi(json['status']),
        amount: (json['amount'] as num).toInt(),
        checkout: PaymentCheckout.fromJson(
          {...json, 'paymentId': json['id'], 'chargeId': json['id']},
          reason: 'Rechargement Wayicar',
        ),
      );

  final String id;
  final ChargeStatus status;
  final int amount;

  /// Null when the operator asks for the payment on the phone by itself.
  final PaymentCheckout? checkout;

  bool get isPending => status == ChargeStatus.initiated || status == ChargeStatus.pending;
}
