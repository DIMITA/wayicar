import 'package:flutter/foundation.dart';

import '../../bookings/domain/booking.dart';
import 'payment_codes.dart';
import 'payment_operator.dart';

int _int(Object? value) => (value as num?)?.toInt() ?? 0;

DateTime? _instant(Object? value) => value == null ? null : DateTime.tryParse(value.toString());

final _epoch = DateTime.fromMillisecondsSinceEpoch(0, isUtc: true);

Map<String, dynamic> _map(Object? value) => value is Map<String, dynamic> ? value : const {};

List<Map<String, dynamic>> _maps(Object? value) =>
    value is List ? value.whereType<Map<String, dynamic>>().toList() : const [];

List<PriceLine> _lines(Object? value) => _maps(value).map(PriceLine.fromJson).toList();

/// An item of `GET /me/payments/transactions`. [raw] feeds the offline copy.
@immutable
class PaymentTransaction {
  const PaymentTransaction({
    required this.raw,
    required this.id,
    required this.type,
    required this.status,
    required this.state,
    required this.amount,
    required this.occurredAt,
    this.bookingId,
    this.bookingReference,
    this.operator,
    this.phoneMasked,
    this.providerReference,
    this.failureReason,
  });

  factory PaymentTransaction.fromJson(Map<String, dynamic> json) => PaymentTransaction(
    raw: json,
    id: json['id']?.toString() ?? '',
    type: TransactionType.fromApi(json['type']),
    status: json['status']?.toString() ?? '',
    state: TransactionState.fromApi(json['state']),
    amount: _int(json['amount']),
    occurredAt: _instant(json['occurredAt']) ?? _epoch,
    bookingId: json['bookingId'] as String?,
    bookingReference: json['bookingReference'] as String?,
    operator: json['operator'] as String?,
    phoneMasked: json['phoneMasked'] as String?,
    providerReference: json['providerReference'] as String?,
    failureReason: json['failureReason'] as String?,
  );

  final Map<String, dynamic> raw;
  final String id;
  final TransactionType type;
  final String status;
  final TransactionState state;
  final int amount;
  final DateTime occurredAt;
  final String? bookingId;
  final String? bookingReference;
  final String? operator;
  final String? phoneMasked;
  final String? providerReference;
  final String? failureReason;

  String get statusLabel => transactionStatusLabel(type, status);
}

/// Rental, service fee and deposit parts of an amount.
@immutable
class MoneySplit {
  const MoneySplit({required this.rental, required this.serviceFee, required this.deposit, required this.total});

  factory MoneySplit.fromJson(Map<String, dynamic> json) => MoneySplit(
    rental: _int(json['rental']),
    serviceFee: _int(json['serviceFee']),
    deposit: _int(json['deposit']),
    total: _int(json['total']),
  );

  final int rental;
  final int serviceFee;
  final int deposit;
  final int total;
}

/// The deposit kept in escrow (D-001): released, retained or still held.
@immutable
class DepositBalance {
  const DepositBalance({required this.collected, required this.released, required this.retained, required this.held});

  factory DepositBalance.fromJson(Map<String, dynamic> json) => DepositBalance(
    collected: _int(json['collected']),
    released: _int(json['released']),
    retained: _int(json['retained']),
    held: _int(json['held']),
  );

  final int collected;
  final int released;
  final int retained;
  final int held;
}

@immutable
class OwnerShare {
  const OwnerShare({
    required this.earned,
    required this.providerFee,
    required this.depositRetained,
    required this.paidOut,
    required this.balance,
  });

  factory OwnerShare.fromJson(Map<String, dynamic> json) => OwnerShare(
    earned: _int(json['earned']),
    providerFee: (json['providerFee'] as num?)?.toInt() ?? 0,
    depositRetained: _int(json['depositRetained']),
    paidOut: _int(json['paidOut']),
    balance: _int(json['balance']),
  );

  final int earned;

  /// Fee of the payment provider, taken from [earned].
  final int providerFee;
  final int depositRetained;
  final int paidOut;

  /// Still owed to the owner.
  final int balance;
}

/// A Mobile Money charge of the renter (bilan, renter and staff only).
@immutable
class ChargeRecord {
  const ChargeRecord({
    required this.id,
    required this.status,
    required this.state,
    required this.amount,
    required this.refundedAmount,
    required this.lines,
    required this.createdAt,
    this.operator,
    this.phoneMasked,
    this.providerReference,
    this.failureReason,
  });

  factory ChargeRecord.fromJson(Map<String, dynamic> json) => ChargeRecord(
    id: json['id']?.toString() ?? '',
    status: json['status']?.toString() ?? '',
    state: TransactionState.fromApi(json['state']),
    amount: _int(json['amount']),
    refundedAmount: _int(json['refundedAmount']),
    lines: _lines(json['lines']),
    createdAt: _instant(json['createdAt']) ?? _epoch,
    operator: json['operator'] as String?,
    phoneMasked: json['phoneMasked'] as String?,
    providerReference: json['providerReference'] as String?,
    failureReason: json['failureReason'] as String?,
  );

  final String id;
  final String status;
  final TransactionState state;
  final int amount;
  final int refundedAmount;
  final List<PriceLine> lines;
  final DateTime createdAt;
  final String? operator;
  final String? phoneMasked;
  final String? providerReference;
  final String? failureReason;

  String get statusLabel => transactionStatusLabel(TransactionType.charge, status);
}

/// A refund or a deposit settlement (MFC-06D).
@immutable
class RefundRecord {
  const RefundRecord({
    required this.id,
    required this.kind,
    required this.status,
    required this.amount,
    required this.retainedAmount,
    required this.createdAt,
    this.completedAt,
    this.failureReason,
  });

  factory RefundRecord.fromJson(Map<String, dynamic> json) => RefundRecord(
    id: json['id']?.toString() ?? '',
    kind: TransactionType.fromApi(json['kind']),
    status: RefundStatus.fromApi(json['status']),
    amount: _int(json['amount']),
    retainedAmount: _int(json['retainedAmount']),
    createdAt: _instant(json['createdAt']) ?? _epoch,
    completedAt: _instant(json['completedAt']),
    failureReason: json['failureReason'] as String?,
  );

  final String id;
  final TransactionType kind;
  final RefundStatus status;
  final int amount;
  final int retainedAmount;
  final DateTime createdAt;
  final DateTime? completedAt;
  final String? failureReason;
}

/// `GET /payments/bookings/:id`: what was actually collected, refunded and
/// owed, read from the ledger. The owner never gets [charges] nor
/// [refunds]; the renter never gets [platformCommission] nor [owner].
@immutable
class BookingFinancials {
  const BookingFinancials({
    required this.raw,
    required this.bookingId,
    required this.reference,
    required this.collected,
    required this.refunded,
    required this.deposit,
    this.platformCommission,
    this.owner,
    this.charges,
    this.refunds,
  });

  factory BookingFinancials.fromJson(Map<String, dynamic> json) => BookingFinancials(
    raw: json,
    bookingId: json['bookingId']?.toString() ?? '',
    reference: json['reference']?.toString() ?? '',
    collected: MoneySplit.fromJson(_map(json['collected'])),
    refunded: MoneySplit.fromJson(_map(json['refunded'])),
    deposit: DepositBalance.fromJson(_map(json['deposit'])),
    platformCommission: json['platform'] is Map ? _int(_map(json['platform'])['commission']) : null,
    owner: json['owner'] is Map ? OwnerShare.fromJson(_map(json['owner'])) : null,
    charges: json['charges'] is List ? _maps(json['charges']).map(ChargeRecord.fromJson).toList() : null,
    refunds: json['refunds'] is List ? _maps(json['refunds']).map(RefundRecord.fromJson).toList() : null,
  );

  final Map<String, dynamic> raw;
  final String bookingId;
  final String reference;
  final MoneySplit collected;
  final MoneySplit refunded;
  final DepositBalance deposit;
  final int? platformCommission;
  final OwnerShare? owner;
  final List<ChargeRecord>? charges;
  final List<RefundRecord>? refunds;
}

/// A booking covered by a payout, and its share; negative for a debt
/// deducted (a refund after an earlier payout).
@immutable
class PayoutItem {
  const PayoutItem(this.bookingId, this.amount, {this.bookingReference});

  factory PayoutItem.fromJson(Map<String, dynamic> json) => PayoutItem(
    json['bookingId']?.toString() ?? '',
    _int(json['amount']),
    bookingReference: json['bookingReference'] as String?,
  );

  final String bookingId;
  final int amount;

  /// Missing from payouts and statements issued before the API sent it.
  final String? bookingReference;
}

/// `GET /me/receipts/:id` (MFC-06G).
@immutable
class Receipt {
  const Receipt({
    required this.raw,
    required this.id,
    required this.number,
    required this.type,
    required this.amount,
    required this.issuer,
    required this.issuedAt,
    required this.lines,
    required this.items,
    this.bookingId,
    this.bookingReference,
    this.operator,
    this.phoneMasked,
    this.providerReference,
  });

  factory Receipt.fromJson(Map<String, dynamic> json) {
    final details = _map(json['details']);
    final number = json['number']?.toString() ?? '';
    return Receipt(
      raw: json,
      id: json['id']?.toString() ?? '',
      number: number,
      type: ReceiptType.fromApi(json['type'], number),
      amount: _int(json['amount']),
      issuer: json['issuer']?.toString() ?? 'Wayicar',
      issuedAt: _instant(json['issuedAt']) ?? _epoch,
      lines: _lines(details['lines']),
      items: _maps(details['items']).map(PayoutItem.fromJson).toList(),
      bookingId: json['bookingId'] as String?,
      bookingReference: details['bookingReference'] as String?,
      operator: details['operator'] as String?,
      phoneMasked: details['phoneMasked'] as String?,
      providerReference: details['providerReference'] as String?,
    );
  }

  final Map<String, dynamic> raw;
  final String id;
  final String number;
  final ReceiptType type;
  final int amount;
  final String issuer;
  final DateTime issuedAt;
  final List<PriceLine> lines;

  /// Payout statement: the bookings it covers.
  final List<PayoutItem> items;
  final String? bookingId;
  final String? bookingReference;
  final String? operator;
  final String? phoneMasked;
  final String? providerReference;
}

/// `GET /me/payout-account`: the number is never sent in clear.
@immutable
class PayoutAccount {
  const PayoutAccount({
    required this.raw,
    required this.operator,
    required this.phoneMasked,
    required this.holderName,
    this.updatedAt,
  });

  factory PayoutAccount.fromJson(Map<String, dynamic> json) => PayoutAccount(
    raw: json,
    operator: json['operator']?.toString() ?? '',
    phoneMasked: json['phoneMasked']?.toString() ?? '',
    holderName: json['holderName']?.toString() ?? '',
    updatedAt: _instant(json['updatedAt']),
  );

  final Map<String, dynamic> raw;
  final String operator;
  final String phoneMasked;
  final String holderName;
  final DateTime? updatedAt;

  bool get isBank => operator == PaymentOperator.bank.code;
}

/// `PUT /me/payout-account`.
@immutable
class PayoutAccountInput {
  const PayoutAccountInput({required this.operator, required this.phone, required this.holderName, required this.code});

  final String operator;

  /// E.164.
  final String phone;
  final String holderName;

  /// Sent to the verified phone of the account for this [operator] and
  /// [phone] (`POST /me/payout-account/code`).
  final String code;
}

/// A payout to the owner (MFC-06E).
@immutable
class Payout {
  const Payout({
    required this.raw,
    required this.id,
    required this.status,
    required this.state,
    required this.amount,
    required this.items,
    required this.blockers,
    required this.createdAt,
    this.operator,
    this.phoneMasked,
    this.providerReference,
    this.failureReason,
    this.completedAt,
  });

  factory Payout.fromJson(Map<String, dynamic> json) => Payout(
    raw: json,
    id: json['id']?.toString() ?? '',
    status: PayoutStatus.fromApi(json['status']),
    state: TransactionState.fromApi(json['state']),
    amount: _int(json['amount']),
    items: _maps(json['items']).map(PayoutItem.fromJson).toList(),
    blockers: _blockers(json['blockers']),
    createdAt: _instant(json['createdAt']) ?? _epoch,
    operator: json['operator'] as String?,
    phoneMasked: json['phoneMasked'] as String?,
    providerReference: json['providerReference'] as String?,
    failureReason: json['failureReason'] as String?,
    completedAt: _instant(json['completedAt']),
  );

  final Map<String, dynamic> raw;
  final String id;
  final PayoutStatus status;
  final TransactionState state;
  final int amount;
  final List<PayoutItem> items;
  final List<PayoutBlocker> blockers;
  final DateTime createdAt;
  final String? operator;
  final String? phoneMasked;
  final String? providerReference;
  final String? failureReason;
  final DateTime? completedAt;
}

List<PayoutBlocker> _blockers(Object? value) => value is List ? value.map(PayoutBlocker.fromApi).toList() : const [];

/// What a booking owes the owner, and why it waits (`wait`).
@immutable
class Earning {
  const Earning({required this.bookingId, required this.reference, required this.balance, this.wait});

  factory Earning.fromJson(Map<String, dynamic> json) => Earning(
    bookingId: json['bookingId']?.toString() ?? '',
    reference: json['reference']?.toString() ?? '',
    balance: _int(json['balance']),
    wait: json['wait'] as String?,
  );

  final String bookingId;
  final String reference;

  /// Negative when the owner owes money back (a later refund).
  final int balance;
  final String? wait;
}

/// `GET /me/payouts/overview`.
@immutable
class PayoutOverview {
  const PayoutOverview({
    required this.raw,
    required this.availableAmount,
    required this.pendingAmount,
    required this.blockers,
    required this.earnings,
    this.openPayout,
  });

  factory PayoutOverview.fromJson(Map<String, dynamic> json) => PayoutOverview(
    raw: json,
    availableAmount: _int(json['availableAmount']),
    pendingAmount: _int(json['pendingAmount']),
    blockers: _blockers(json['blockers']),
    earnings: _maps(json['earnings']).map(Earning.fromJson).toList(),
    openPayout: json['openPayout'] is Map<String, dynamic> ? Payout.fromJson(_map(json['openPayout'])) : null,
  );

  final Map<String, dynamic> raw;
  final int availableAmount;
  final int pendingAmount;
  final List<PayoutBlocker> blockers;
  final List<Earning> earnings;
  final Payout? openPayout;
}

/// `GET /me/payments/transactions/:id`: the history item and the full view
/// of the operation (`details`), read by type.
@immutable
class PaymentTransactionDetail {
  const PaymentTransactionDetail({required this.raw, required this.transaction, required this.details});

  factory PaymentTransactionDetail.fromJson(Map<String, dynamic> json) => PaymentTransactionDetail(
    raw: json,
    transaction: PaymentTransaction.fromJson(json),
    details: _map(json['details']),
  );

  final Map<String, dynamic> raw;
  final PaymentTransaction transaction;
  final Map<String, dynamic> details;

  List<PriceLine> get lines => _lines(details['lines']);

  /// Payout: the bookings it covers.
  List<PayoutItem> get items => _maps(details['items']).map(PayoutItem.fromJson).toList();

  List<PayoutBlocker> get blockers => _blockers(details['blockers']);

  /// Refund or deposit settlement: why it was requested.
  String? get reasonLabel => details['reason'] is String ? refundReasonLabel(details['reason'] as String) : null;

  /// When the operation closed: paid, refunded or paid out.
  DateTime? get completedAt => _instant(details['succeededAt'] ?? details['completedAt']);
}
