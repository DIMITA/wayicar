import 'package:flutter/foundation.dart';

import 'booking_codes.dart';

int _int(Object? value) => (value as num?)?.toInt() ?? 0;

int? _intOrNull(Object? value) => (value as num?)?.toInt();

DateTime? _instant(Object? value) => value == null ? null : DateTime.tryParse(value.toString());

Map<String, dynamic> _map(Object? value) => value is Map<String, dynamic> ? value : const {};

List<Map<String, dynamic>> _maps(Object? value) =>
    value is List ? value.whereType<Map<String, dynamic>>().toList() : const [];

List<String> _strings(Object? value) => value is List ? value.map((item) => item.toString()).toList() : const [];

@immutable
class PriceLine {
  const PriceLine(this.kind, this.amount);

  factory PriceLine.fromJson(Map<String, dynamic> json) =>
      PriceLine(PriceLineKind.fromApi(json['kind']), _int(json['amount']));

  final PriceLineKind kind;
  final int amount;
}

/// `price` of a quote, a booking or a change. The owner share is only sent
/// to the owner and the staff.
@immutable
class BookingPrice {
  const BookingPrice({
    required this.rentalAmount,
    required this.optionsAmount,
    required this.subtotal,
    required this.serviceFeeAmount,
    required this.depositAmount,
    required this.totalAmount,
    required this.lines,
    this.commissionPercent,
    this.commissionAmount,
    this.ownerPayoutAmount,
  });

  factory BookingPrice.fromJson(Map<String, dynamic> json) => BookingPrice(
        rentalAmount: _int(json['rentalAmount']),
        optionsAmount: _int(json['optionsAmount']),
        subtotal: _int(json['subtotal']),
        serviceFeeAmount: _int(json['serviceFeeAmount']),
        depositAmount: _int(json['depositAmount']),
        totalAmount: _int(json['totalAmount']),
        lines: _maps(json['lines']).map(PriceLine.fromJson).toList(),
        commissionPercent: _intOrNull(json['commissionPercent']),
        commissionAmount: _intOrNull(json['commissionAmount']),
        ownerPayoutAmount: _intOrNull(json['ownerPayoutAmount']),
      );

  final int rentalAmount;
  final int optionsAmount;
  final int subtotal;
  final int serviceFeeAmount;
  final int depositAmount;
  final int totalAmount;
  final List<PriceLine> lines;
  final int? commissionPercent;
  final int? commissionAmount;
  final int? ownerPayoutAmount;
}

@immutable
class CancellationTier {
  const CancellationTier(this.minHoursBeforeStart, this.refundPercent);

  factory CancellationTier.fromJson(Map<String, dynamic> json) =>
      CancellationTier(_int(json['minHoursBeforeStart']), _int(json['refundPercent']));

  final int minHoursBeforeStart;
  final int refundPercent;
}

/// The cancellation policy frozen on the booking (RG-BOOK-06).
@immutable
class CancellationPolicy {
  const CancellationPolicy(this.policy, this.tiers);

  factory CancellationPolicy.fromJson(Map<String, dynamic> json) => CancellationPolicy(
        json['policy']?.toString() ?? '',
        _maps(json['tiers']).map(CancellationTier.fromJson).toList(),
      );

  final String policy;
  final List<CancellationTier> tiers;
}

/// `POST /bookings/quote`: the price the renter is about to accept.
@immutable
class BookingQuote {
  const BookingQuote({
    required this.available,
    required this.unavailableReasons,
    required this.instantBooking,
    required this.days,
    required this.baseAmount,
    required this.promotionDiscount,
    required this.longDurationDiscount,
    required this.longDurationDiscountPercent,
    required this.includedKm,
    required this.price,
    required this.policy,
    required this.ownerResponseHours,
    required this.paymentDeadlineMinutes,
  });

  factory BookingQuote.fromJson(Map<String, dynamic> json) {
    final quote = _map(json['quote']);
    return BookingQuote(
      available: json['available'] as bool? ?? false,
      unavailableReasons: _strings(json['unavailableReasons']),
      instantBooking: json['instantBooking'] as bool? ?? false,
      days: _int(quote['days']),
      baseAmount: _int(quote['baseAmount']),
      promotionDiscount: _int(quote['promotionDiscount']),
      longDurationDiscount: _int(quote['longDurationDiscount']),
      longDurationDiscountPercent: _int(quote['longDurationDiscountPercent']),
      includedKm: _intOrNull(quote['includedKm']),
      price: BookingPrice.fromJson(_map(json['price'])),
      policy: CancellationPolicy.fromJson(_map(json['cancellation'])),
      ownerResponseHours: _int(json['ownerResponseHours']),
      paymentDeadlineMinutes: _int(json['paymentDeadlineMinutes']),
    );
  }

  final bool available;
  final List<String> unavailableReasons;
  final bool instantBooking;
  final int days;
  final int baseAmount;
  final int promotionDiscount;
  final int longDurationDiscount;
  final int longDurationDiscountPercent;
  final int? includedKm;
  final BookingPrice price;
  final CancellationPolicy policy;
  final int ownerResponseHours;
  final int paymentDeadlineMinutes;
}

@immutable
class BookingPerson {
  const BookingPerson(this.id, this.firstName);

  factory BookingPerson.fromJson(Map<String, dynamic> json) =>
      BookingPerson(json['id']?.toString() ?? '', json['firstName']?.toString() ?? '');

  final String id;
  final String firstName;
}

/// `bookings.defaultTimezone`: the zone of a vehicle whose country is unknown.
const defaultBookingTimezone = 'Africa/Porto-Novo';

@immutable
class BookingVehicle {
  const BookingVehicle({
    required this.id,
    required this.brand,
    required this.model,
    this.year,
    this.city,
    this.timezone = defaultBookingTimezone,
    this.locationLabel,
    this.mainPhotoUrl,
    this.plateNumber,
    this.address,
    this.handoverStartTime,
    this.handoverEndTime,
  });

  factory BookingVehicle.fromJson(Map<String, dynamic> json) => BookingVehicle(
        id: json['id']?.toString() ?? '',
        brand: json['brand']?.toString() ?? '',
        model: json['model']?.toString() ?? '',
        year: _intOrNull(json['year']),
        city: json['city'] as String?,
        timezone: json['timezone'] as String? ?? defaultBookingTimezone,
        locationLabel: json['locationLabel'] as String?,
        mainPhotoUrl: json['mainPhotoUrl'] as String?,
        plateNumber: json['plateNumber'] as String?,
        address: json['address'] as String?,
        handoverStartTime: json['handoverStartTime'] as String?,
        handoverEndTime: json['handoverEndTime'] as String?,
      );

  final String id;
  final String brand;
  final String model;
  final int? year;
  final String? city;

  /// IANA zone the booking times are shown in (`vehicle.timezone`).
  final String timezone;
  final String? locationLabel;
  final String? mainPhotoUrl;

  /// Null for the renter until the booking is paid.
  final String? plateNumber;
  final String? address;
  final String? handoverStartTime;
  final String? handoverEndTime;

  String get title => '$brand $model'.trim();

  String get place => [locationLabel, city].whereType<String>().where((part) => part.isNotEmpty).join(', ');
}

@immutable
class BookingDeadlines {
  const BookingDeadlines({this.response, this.payment});

  final DateTime? response;
  final DateTime? payment;
}

/// A charge, refund or deposit movement requested by the booking.
@immutable
class BookingPaymentItem {
  const BookingPaymentItem({
    required this.id,
    required this.kind,
    required this.status,
    required this.amount,
    required this.createdAt,
    this.changeId,
    this.failureReason,
  });

  factory BookingPaymentItem.fromJson(Map<String, dynamic> json) => BookingPaymentItem(
        id: json['id']?.toString() ?? '',
        kind: PaymentKind.fromApi(json['kind']),
        status: PaymentStatus.fromApi(json['status']),
        amount: _int(json['amount']),
        createdAt: _instant(json['createdAt']) ?? DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
        changeId: json['changeId'] as String?,
        failureReason: json['failureReason'] as String?,
      );

  final String id;
  final PaymentKind kind;
  final PaymentStatus status;
  final int amount;
  final DateTime createdAt;
  final String? changeId;
  final String? failureReason;
}

@immutable
class BookingPayments {
  const BookingPayments({
    required this.paidAmount,
    required this.refundedAmount,
    required this.refundPendingAmount,
    required this.items,
  });

  factory BookingPayments.fromJson(Map<String, dynamic> json) => BookingPayments(
        paidAmount: _int(json['paidAmount']),
        refundedAmount: _int(json['refundedAmount']),
        refundPendingAmount: _int(json['refundPendingAmount']),
        items: _maps(json['items']).map(BookingPaymentItem.fromJson).toList(),
      );

  final int paidAmount;
  final int refundedAmount;
  final int refundPendingAmount;
  final List<BookingPaymentItem> items;
}

@immutable
class BookingDeposit {
  const BookingDeposit({required this.amount, required this.status, this.retainedAmount});

  factory BookingDeposit.fromJson(Map<String, dynamic> json) => BookingDeposit(
        amount: _int(json['amount']),
        status: json['status']?.toString() ?? '',
        retainedAmount: _intOrNull(json['retainedAmount']),
      );

  final int amount;
  final String status;
  final int? retainedAmount;
}

/// Readings of the check-in or the check-out: one party proposes, the other
/// confirms by sending the same values (MFC-05E).
@immutable
class Handover {
  const Handover({
    required this.mileageKm,
    required this.fuelLevelPercent,
    required this.proposedBy,
    required this.confirmedBy,
    required this.notes,
    required this.damageReportedBy,
    this.updatedAt,
  });

  factory Handover.fromJson(Map<String, dynamic> json) => Handover(
        mileageKm: _int(json['mileageKm']),
        fuelLevelPercent: _int(json['fuelLevelPercent']),
        proposedBy: BookingRole.fromApi(json['proposedBy']),
        confirmedBy: _roles(json['confirmedBy']),
        notes: {
          for (final MapEntry(:key, :value) in _map(json['notes']).entries)
            if (BookingRole.fromApi(key) case final role? when value is String) role: value,
        },
        damageReportedBy: _roles(json['damageReportedBy']),
        updatedAt: _instant(json['updatedAt']),
      );

  static Set<BookingRole> _roles(Object? value) => _strings(value).map(BookingRole.fromApi).whereType<BookingRole>().toSet();

  static Handover? maybe(Object? value) => value is Map<String, dynamic> ? Handover.fromJson(value) : null;

  final int mileageKm;
  final int fuelLevelPercent;
  final BookingRole? proposedBy;
  final Set<BookingRole> confirmedBy;
  final Map<BookingRole, String> notes;
  final Set<BookingRole> damageReportedBy;
  final DateTime? updatedAt;
}

/// A modification or extension request (MFC-05C).
@immutable
class BookingChange {
  const BookingChange({
    required this.id,
    required this.kind,
    required this.status,
    required this.requestedBy,
    required this.startAt,
    required this.endAt,
    required this.previousStartAt,
    required this.previousEndAt,
    required this.difference,
    required this.chargeAmount,
    required this.refundAmount,
    required this.createdAt,
    this.totalAmount,
    this.message,
    this.responseDeadline,
    this.paymentDeadline,
    this.actions = const {},
  });

  factory BookingChange.fromJson(Map<String, dynamic> json) {
    final previous = _map(json['previous']);
    return BookingChange(
      id: json['id']?.toString() ?? '',
      kind: ChangeKind.fromApi(json['kind']),
      status: ChangeStatus.fromApi(json['status']),
      requestedBy: BookingRole.fromApi(json['requestedBy']),
      startAt: _instant(json['startAt'])!,
      endAt: _instant(json['endAt'])!,
      previousStartAt: _instant(previous['startAt']) ?? _instant(json['startAt'])!,
      previousEndAt: _instant(previous['endAt']) ?? _instant(json['endAt'])!,
      difference: _int(json['difference']),
      chargeAmount: _int(json['chargeAmount']),
      refundAmount: _int(json['refundAmount']),
      totalAmount: _intOrNull(_map(json['price'])['totalAmount']),
      message: json['message'] as String?,
      responseDeadline: _instant(json['responseDeadline']),
      paymentDeadline: _instant(json['paymentDeadline']),
      actions: _strings(json['actions']).map(ChangeAction.fromApi).whereType<ChangeAction>().toSet(),
      createdAt: _instant(json['createdAt']) ?? DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
    );
  }

  final String id;
  final ChangeKind kind;
  final ChangeStatus status;
  final BookingRole? requestedBy;
  final DateTime startAt;
  final DateTime endAt;
  final DateTime previousStartAt;
  final DateTime previousEndAt;
  final int difference;
  final int chargeAmount;
  final int refundAmount;
  final int? totalAmount;
  final String? message;
  final DateTime? responseDeadline;
  final DateTime? paymentDeadline;
  final DateTime createdAt;

  /// What the current user may do (`actions`), never guessed by the app.
  final Set<ChangeAction> actions;

  bool can(ChangeAction action) => actions.contains(action);
}

/// A condition of the check-in or check-out, shown before the attempt
/// (`checkInRequirements`, `checkOutRequirements`).
@immutable
class HandoverRequirement {
  const HandoverRequirement({required this.code, required this.met, required this.message, this.availableAt});

  factory HandoverRequirement.fromJson(Map<String, dynamic> json) => HandoverRequirement(
        code: json['code']?.toString() ?? '',
        met: json['met'] == true,
        message: json['message']?.toString() ?? '',
        availableAt: _instant(json['availableAt']),
      );

  static const windowOpen = 'CHECK_IN_WINDOW_OPEN';
  static const contractSigned = 'CONTRACT_SIGNED';
  static const inspectionComplete = 'INSPECTION_COMPLETE';

  /// Null when the API sent none (not the matching status).
  static List<HandoverRequirement>? listFrom(Object? value) =>
      value is List ? _maps(value).map(HandoverRequirement.fromJson).toList() : null;

  final String code;
  final bool met;
  final String message;

  /// When the check-in window opens (`CHECK_IN_WINDOW_OPEN`).
  final DateTime? availableAt;
}

/// `GET /bookings/:id`. [raw] is kept for the offline copy.
@immutable
class Booking {
  const Booking({
    required this.raw,
    required this.id,
    required this.reference,
    required this.status,
    required this.role,
    required this.vehicle,
    required this.renter,
    required this.owner,
    required this.startAt,
    required this.endAt,
    required this.days,
    required this.options,
    required this.instantBooking,
    required this.price,
    required this.cancellationPolicy,
    required this.deadlines,
    required this.payments,
    required this.deposit,
    required this.changes,
    required this.actions,
    this.renterMessage,
    this.ownerMessage,
    this.checkIn,
    this.checkOut,
    this.refusalReason,
    this.cancellationReason,
    this.disputeOpenedAt,
    this.checkedOutAt,
    this.checkInRequirements,
    this.checkOutRequirements,
  });

  factory Booking.fromJson(Map<String, dynamic> json) {
    final cancellation = _map(json['cancellation']);
    final deadlines = _map(json['deadlines']);
    return Booking(
      raw: json,
      id: json['id'].toString(),
      reference: json['reference']?.toString() ?? '',
      status: BookingStatus.fromApi(json['status']),
      role: BookingRole.fromApi(json['role']) ?? BookingRole.renter,
      vehicle: BookingVehicle.fromJson(_map(json['vehicle'])),
      renter: BookingPerson.fromJson(_map(json['renter'])),
      owner: BookingPerson.fromJson(_map(json['owner'])),
      startAt: _instant(json['startAt'])!,
      endAt: _instant(json['endAt'])!,
      days: _int(json['days']),
      options: _strings(json['options']),
      instantBooking: json['instantBooking'] as bool? ?? false,
      renterMessage: json['renterMessage'] as String?,
      ownerMessage: json['ownerMessage'] as String?,
      price: BookingPrice.fromJson(_map(json['price'])),
      cancellationPolicy: CancellationPolicy.fromJson(cancellation),
      cancellationReason: cancellation['reason'] as String?,
      deadlines: BookingDeadlines(
        response: _instant(deadlines['response']),
        payment: _instant(deadlines['payment']),
      ),
      payments: BookingPayments.fromJson(_map(json['payments'])),
      deposit: BookingDeposit.fromJson(_map(json['deposit'])),
      checkIn: Handover.maybe(json['checkIn']),
      checkOut: Handover.maybe(json['checkOut']),
      checkInRequirements: HandoverRequirement.listFrom(json['checkInRequirements']),
      checkOutRequirements: HandoverRequirement.listFrom(json['checkOutRequirements']),
      changes: _maps(json['changes']).map(BookingChange.fromJson).toList(),
      actions: _strings(json['actions']).map(BookingAction.fromApi).whereType<BookingAction>().toSet(),
      refusalReason: json['refusalReason'] as String?,
      disputeOpenedAt: _instant(_map(json['dispute'])['openedAt']),
      checkedOutAt: _instant(json['checkedOutAt']),
    );
  }

  final Map<String, dynamic> raw;
  final String id;
  final String reference;
  final BookingStatus status;
  final BookingRole role;
  final BookingVehicle vehicle;
  final BookingPerson renter;
  final BookingPerson owner;
  final DateTime startAt;
  final DateTime endAt;
  final int days;
  final List<String> options;
  final bool instantBooking;
  final String? renterMessage;
  final String? ownerMessage;
  final BookingPrice price;
  final CancellationPolicy cancellationPolicy;
  final String? cancellationReason;
  final BookingDeadlines deadlines;
  final BookingPayments payments;
  final BookingDeposit deposit;
  final Handover? checkIn;
  final Handover? checkOut;
  final List<BookingChange> changes;
  final Set<BookingAction> actions;
  final String? refusalReason;
  final DateTime? disputeOpenedAt;
  final DateTime? checkedOutAt;

  /// `CONFIRMED` only; null otherwise.
  final List<HandoverRequirement>? checkInRequirements;

  /// `IN_PROGRESS` only; null otherwise.
  final List<HandoverRequirement>? checkOutRequirements;

  /// The other party, as seen by the current user.
  BookingPerson get counterpart => role == BookingRole.owner ? renter : owner;

  bool can(BookingAction action) => actions.contains(action);

  BookingChange? changeById(String id) {
    for (final change in changes) {
      if (change.id == id) return change;
    }
    return null;
  }
}

/// An item of `GET /me/bookings`. [raw] is kept for the offline copy.
@immutable
class BookingSummary {
  const BookingSummary({
    required this.raw,
    required this.id,
    required this.reference,
    required this.status,
    required this.role,
    required this.vehicleTitle,
    required this.counterpartName,
    required this.startAt,
    required this.endAt,
    required this.totalAmount,
    this.mainPhotoUrl,
    this.ownerPayoutAmount,
    this.deadlineKind,
    this.deadlineAt,
    this.disputeWindowEndsAt,
  });

  factory BookingSummary.fromJson(Map<String, dynamic> json) {
    final vehicle = BookingVehicle.fromJson(_map(json['vehicle']));
    return BookingSummary(
      raw: json,
      id: json['id'].toString(),
      reference: json['reference']?.toString() ?? '',
      status: BookingStatus.fromApi(json['status']),
      role: BookingRole.fromApi(json['role']) ?? BookingRole.renter,
      vehicleTitle: vehicle.title,
      mainPhotoUrl: vehicle.mainPhotoUrl,
      counterpartName: BookingPerson.fromJson(_map(json['counterpart'])).firstName,
      startAt: _instant(json['startAt'])!,
      endAt: _instant(json['endAt'])!,
      totalAmount: _int(json['totalAmount']),
      ownerPayoutAmount: _intOrNull(json['ownerPayoutAmount']),
      deadlineKind: DeadlineKind.fromApi(json['deadlineKind']),
      deadlineAt: _instant(json['deadlineAt']),
      disputeWindowEndsAt: _instant(json['disputeWindowEndsAt']),
    );
  }

  final Map<String, dynamic> raw;
  final String id;
  final String reference;
  final BookingStatus status;
  final BookingRole role;
  final String vehicleTitle;
  final String? mainPhotoUrl;
  final String counterpartName;
  final DateTime startAt;
  final DateTime endAt;
  final int totalAmount;
  final int? ownerPayoutAmount;

  /// The deadline that expires the booking if nobody acts.
  final DeadlineKind? deadlineKind;
  final DateTime? deadlineAt;

  /// `COMPLETED` only: a dispute may be opened until then.
  final DateTime? disputeWindowEndsAt;
}

@immutable
class BookingPage {
  const BookingPage({required this.items, required this.total, required this.page, required this.pageSize});

  factory BookingPage.fromJson(Map<String, dynamic> json) => BookingPage(
        items: _maps(json['items']).map(BookingSummary.fromJson).toList(),
        total: _int(json['total']),
        page: _int(json['page']),
        pageSize: _int(json['pageSize']),
      );

  final List<BookingSummary> items;
  final int total;
  final int page;
  final int pageSize;

  bool get hasMore => page * pageSize < total;
}

/// `GET /bookings/:id/events`.
@immutable
class BookingEvent {
  const BookingEvent({required this.id, required this.type, required this.occurredAt, this.toStatus});

  factory BookingEvent.fromJson(Map<String, dynamic> json) => BookingEvent(
        id: json['id']?.toString() ?? '',
        type: json['type']?.toString() ?? '',
        toStatus: json['toStatus'] == null ? null : BookingStatus.fromApi(json['toStatus']),
        occurredAt: _instant(json['occurredAt']) ?? DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
      );

  final String id;
  final String type;
  final BookingStatus? toStatus;
  final DateTime occurredAt;
}

/// `GET /bookings/:id/cancellation`: what a cancellation now would give back.
@immutable
class CancellationEstimate {
  const CancellationEstimate({
    required this.cancellable,
    required this.policy,
    required this.hoursBeforeStart,
    required this.refundPercent,
    required this.refundRental,
    required this.refundServiceFee,
    required this.refundDeposit,
    required this.refundTotal,
    required this.retainedTotal,
    required this.ownerPenaltyAmount,
  });

  factory CancellationEstimate.fromJson(Map<String, dynamic> json) {
    final outcome = _map(json['outcome']);
    final refund = _map(outcome['refund']);
    return CancellationEstimate(
      cancellable: json['cancellable'] as bool? ?? false,
      policy: CancellationPolicy.fromJson(json),
      hoursBeforeStart: _intOrNull(json['hoursBeforeStart']),
      refundPercent: _int(outcome['refundPercent']),
      refundRental: _int(refund['rental']),
      refundServiceFee: _int(refund['serviceFee']),
      refundDeposit: _int(refund['deposit']),
      refundTotal: _int(refund['total']),
      retainedTotal: _int(_map(outcome['retained'])['total']),
      ownerPenaltyAmount: _int(outcome['ownerPenaltyAmount']),
    );
  }

  final bool cancellable;
  final CancellationPolicy policy;
  final int? hoursBeforeStart;
  final int refundPercent;
  final int refundRental;
  final int refundServiceFee;
  final int refundDeposit;
  final int refundTotal;
  final int retainedTotal;
  final int ownerPenaltyAmount;
}
