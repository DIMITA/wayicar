import 'package:flutter/foundation.dart';

import 'booking_codes.dart';
import 'booking_delivery.dart';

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

  /// For an extension: the deposit of the booking is already held.
  BookingPrice withoutDeposit() => BookingPrice(
        rentalAmount: rentalAmount,
        optionsAmount: optionsAmount,
        subtotal: subtotal,
        serviceFeeAmount: serviceFeeAmount,
        depositAmount: 0,
        totalAmount: totalAmount - depositAmount,
        lines: [for (final line in lines) if (line.kind != PriceLineKind.deposit) line],
        commissionPercent: commissionPercent,
        commissionAmount: commissionAmount,
        ownerPayoutAmount: ownerPayoutAmount,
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
    this.uniformDailyPrice,
    this.appliedPromoCode,
    this.trackerActive = false,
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
      uniformDailyPrice: _uniformDailyPrice(quote),
      appliedPromoCode: _map(quote['promoCode'])['code'] as String?,
      trackerActive: json['trackerActive'] as bool? ?? false,
    );
  }

  static int? _uniformDailyPrice(Map<String, dynamic> quote) {
    if (_int(quote['promotionDiscount']) > 0 || _int(quote['longDurationDiscount']) > 0) return null;
    final prices = _maps(quote['dayLines']).map((line) => _int(line['price'])).toSet();
    return prices.length == 1 ? prices.single : null;
  }

  /// Null when the price was already lower without the code.
  final String? appliedPromoCode;

  /// The renter must agree before booking (WF-38).
  final bool trackerActive;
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

  /// The price of a day when every day costs the same, without discount.
  final int? uniformDailyPrice;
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

  /// « Toyota RAV4 · 2019 »
  String get titleWithYear => [title, ?year?.toString()].join(' · ');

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

/// Readings of the departure or return, taken from the inspection validated
/// by both parties (MFC-08).
@immutable
class Handover {
  const Handover({required this.mileageKm, required this.fuelLevelPercent, required this.notes, this.recordedAt});

  factory Handover.fromJson(Map<String, dynamic> json) => Handover(
        mileageKm: _int(json['mileageKm']),
        fuelLevelPercent: _int(json['fuelLevelPercent']),
        notes: {
          for (final MapEntry(:key, :value) in _map(json['notes']).entries)
            if (BookingRole.fromApi(key) case final role? when value is String) role: value,
        },
        recordedAt: _instant(json['recordedAt']),
      );

  static Handover? maybe(Object? value) => value is Map<String, dynamic> ? Handover.fromJson(value) : null;

  final int mileageKm;
  final int fuelLevelPercent;
  final Map<BookingRole, String> notes;
  final DateTime? recordedAt;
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
  const HandoverRequirement({
    required this.code,
    required this.met,
    required this.message,
    this.availableAt,
    this.missing = const [],
  });

  factory HandoverRequirement.fromJson(Map<String, dynamic> json) => HandoverRequirement(
        code: json['code']?.toString() ?? '',
        met: json['met'] == true,
        message: json['message']?.toString() ?? '',
        availableAt: _instant(json['availableAt']),
        missing: _strings(json['missing']),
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

  /// Items of the inspection still missing (`INSPECTION_COMPLETE`).
  final List<String> missing;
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
    this.trackerConsentAt,
    this.checkedOutAt,
    this.checkInRequirements,
    this.checkOutRequirements,
    this.delivery,
    this.companyId,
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
      trackerConsentAt: _instant(json['trackerConsentAt']),
      checkedOutAt: _instant(json['checkedOutAt']),
      delivery: BookingDelivery.maybe(json['delivery']),
      companyId: json['companyId'] as String?,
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

  /// Null: the vehicle has no tracker.
  final DateTime? trackerConsentAt;
  final DateTime? checkedOutAt;

  /// Null when the renter collects the vehicle.
  final BookingDelivery? delivery;

  /// The company that pays (WF-40), null for a private booking.
  final String? companyId;

  /// `CONFIRMED` only; null otherwise.
  final List<HandoverRequirement>? checkInRequirements;

  /// `IN_PROGRESS` only; null otherwise.
  final List<HandoverRequirement>? checkOutRequirements;

  /// Frozen with the price; null when unlimited.
  int? get includedKm => _intOrNull(_map(raw['quote'])['includedKm']);

  int? get extraKmPrice => _intOrNull(_map(raw['quote'])['extraKmPrice']);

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
    required this.vehicle,
    required this.counterpartName,
    required this.startAt,
    required this.endAt,
    required this.totalAmount,
    this.days = 1,
    this.includedKm,
    this.cancelledBy,
    this.paidAmount = 0,
    this.refundedAmount = 0,
    this.ownerPayoutAmount,
    this.deadlineKind,
    this.deadlineAt,
    this.disputeWindowEndsAt,
  });

  factory BookingSummary.fromJson(Map<String, dynamic> json) {
    return BookingSummary(
      raw: json,
      id: json['id'].toString(),
      reference: json['reference']?.toString() ?? '',
      status: BookingStatus.fromApi(json['status']),
      role: BookingRole.fromApi(json['role']) ?? BookingRole.renter,
      vehicle: BookingVehicle.fromJson(_map(json['vehicle'])),
      counterpartName: BookingPerson.fromJson(_map(json['counterpart'])).firstName,
      startAt: _instant(json['startAt'])!,
      endAt: _instant(json['endAt'])!,
      totalAmount: _int(json['totalAmount']),
      days: _intOrNull(json['days']) ?? 1,
      includedKm: _intOrNull(json['includedKm']),
      cancelledBy: BookingRole.fromApi(json['cancelledBy']),
      paidAmount: _int(json['paidAmount']),
      refundedAmount: _int(json['refundedAmount']),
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
  final BookingVehicle vehicle;
  final String counterpartName;
  final DateTime startAt;
  final DateTime endAt;
  final int totalAmount;
  final int days;

  /// Null: unlimited.
  final int? includedKm;
  final BookingRole? cancelledBy;
  final int paidAmount;
  final int refundedAmount;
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
