import 'package:flutter/foundation.dart';

import '../../../core/network/result.dart';
import '../../payments/domain/payment_operator.dart';
import 'booking.dart';
import 'booking_codes.dart';
import 'booking_delivery.dart';

/// `POST /bookings`. The terms are accepted by sending the request.
@immutable
class BookingDraft {
  const BookingDraft({
    required this.vehicleId,
    required this.startAt,
    required this.endAt,
    required this.options,
    required this.expectedTotalAmount,
    this.message,
    this.delivery,
    this.promoCode,
    this.companyId,
    this.trackerConsent = false,
    this.idempotencyKey,
  });

  final String vehicleId;
  final DateTime startAt;
  final DateTime endAt;
  final Set<String> options;
  final int expectedTotalAmount;
  final String? message;

  /// Null: the renter collects the vehicle.
  final DeliveryRequest? delivery;
  final String? promoCode;

  /// Booked for a company (WF-40). Null: for oneself.
  final String? companyId;

  /// The renter knows the vehicle carries a tracker (WF-38).
  final bool trackerConsent;

  /// The same for every resend of one request (`Idempotency-Key`); a new
  /// one is generated when null.
  final String? idempotencyKey;

  BookingDraft withIdempotencyKey(String key) => BookingDraft(
    vehicleId: vehicleId,
    startAt: startAt,
    endAt: endAt,
    options: options,
    expectedTotalAmount: expectedTotalAmount,
    message: message,
    promoCode: promoCode,
    companyId: companyId,
    trackerConsent: trackerConsent,
    delivery: delivery,
    idempotencyKey: key,
  );

  /// Identifies the request: a resend with other values needs a new key.
  String get fingerprint => [
    vehicleId,
    startAt.toUtc().toIso8601String(),
    endAt.toUtc().toIso8601String(),
    (options.toList()..sort()).join(','),
    expectedTotalAmount,
    message?.trim() ?? '',
    ...?delivery?.toJson().values,
    promoCode ?? '',
    companyId ?? '',
    trackerConsent,
  ].join('|');
}

/// `{ operator, phone? }`: without [phone], the account number pays.
@immutable
class PaymentRequest {
  const PaymentRequest({required this.operator, this.phone});

  final PaymentOperator operator;

  /// E.164.
  final String? phone;
}

/// Routes of MFC-05 (docs/api/MFC-05.md) and the payment start of MFC-06A.
abstract interface class BookingRepository {
  Future<Result<BookingQuote>> quote({
    required String vehicleId,
    required DateTime startAt,
    required DateTime endAt,
    Set<String> options = const {},
    DeliveryRequest? delivery,
    String? promoCode,
  });

  Future<Result<Booking>> create(BookingDraft draft);

  Future<Result<Booking>> fetch(String id);

  Future<Result<List<BookingEvent>>> events(String id);

  Future<Result<BookingPage>> list({
    BookingRole? role,
    List<BookingStatus> statuses = const [],
    required int page,
    required int pageSize,
  });

  Future<Result<Booking>> accept(String id, {String? message});

  Future<Result<Booking>> refuse(String id, {RefusalReason? reason, String? message});

  /// Starts the Mobile Money payment of the booking, or of [changeId].
  Future<Result<BookingPaymentItem>> pay(String id, PaymentRequest request, {String? changeId});

  Future<Result<CancellationEstimate>> cancellationEstimate(String id);

  Future<Result<Booking>> cancel(String id, {required CancellationReason reason, String? message});

  /// The owner is there with the vehicle (WF-35).
  Future<Result<Booking>> announceDelivery(String id);

  /// The renter has the vehicle.
  Future<Result<Booking>> confirmDelivery(String id);

  Future<Result<BookingChange>> requestChange(String id, {DateTime? startAt, DateTime? endAt, String? message});

  Future<Result<BookingChange>> acceptChange(String id, String changeId);

  Future<Result<BookingChange>> refuseChange(String id, String changeId);

  /// By its author, while pending: the period it held is released.
  Future<Result<BookingChange>> withdrawChange(String id, String changeId);

  /// Creates the MFC-11 case in the same transaction; [claimedAmount] in FCFA.
  Future<Result<Booking>> openDispute(
    String id, {
    required DisputeReason reason,
    required String description,
    int? claimedAmount,
  });
}
