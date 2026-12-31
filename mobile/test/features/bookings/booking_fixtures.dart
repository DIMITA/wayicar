/// API payloads of docs/api/MFC-05.md, with the defaults of a 2-day booking
/// of a Toyota Corolla from 2 to 4 November 2026.
library;

const bookingId = 'b1';

Map<String, dynamic> priceJson({int rental = 70000, int deposit = 100000, int serviceFee = 0}) => {
      'currency': 'XOF',
      'rentalAmount': rental,
      'optionsAmount': 0,
      'subtotal': rental,
      'serviceFeeAmount': serviceFee,
      'depositAmount': deposit,
      'totalAmount': rental + serviceFee + deposit,
      'lines': [
        {'kind': 'RENTAL', 'amount': rental},
        if (serviceFee > 0) {'kind': 'SERVICE_FEE', 'amount': serviceFee},
        if (deposit > 0) {'kind': 'DEPOSIT', 'amount': deposit},
      ],
    };

Map<String, dynamic> tiersPolicyJson() => {
      'policy': 'MODERATE',
      'tiers': [
        {'minHoursBeforeStart': 120, 'refundPercent': 100},
        {'minHoursBeforeStart': 24, 'refundPercent': 50},
      ],
    };

Map<String, dynamic> bookingQuoteJson({
  bool available = true,
  bool instantBooking = false,
  List<String> reasons = const [],
  int rental = 70000,
  int deposit = 100000,
}) =>
    {
      'vehicleId': 'v1',
      'startAt': '2026-11-02T09:00:00.000Z',
      'endAt': '2026-11-04T09:00:00.000Z',
      'instantBooking': instantBooking,
      'available': available,
      'unavailableReasons': reasons,
      'quote': {
        'days': 2,
        'dayLines': [
          {'date': '2026-11-02', 'price': rental ~/ 2, 'promotionPercent': 0},
          {'date': '2026-11-03', 'price': rental ~/ 2, 'promotionPercent': 0},
        ],
        'baseAmount': rental,
        'promotionDiscount': 0,
        'longDurationDiscountPercent': 0,
        'longDurationDiscount': 0,
        'options': [],
        'includedKm': null,
        'extraKmPrice': null,
      },
      'price': priceJson(rental: rental, deposit: deposit),
      'cancellation': tiersPolicyJson(),
      'ownerResponseHours': 2,
      'paymentDeadlineMinutes': 60,
    };

Map<String, dynamic> paymentItemJson({
  String id = 'p1',
  String kind = 'CHARGE',
  String status = 'PENDING',
  int amount = 170000,
  String? changeId,
  String? failureReason,
  String createdAt = '2026-10-20T10:05:00.000Z',
}) =>
    {
      'id': id,
      'kind': kind,
      'purpose': changeId == null ? 'BOOKING' : 'CHANGE',
      'status': status,
      'amount': amount,
      'currency': 'XOF',
      'lines': [
        {'kind': 'RENTAL', 'amount': 70000},
        {'kind': 'DEPOSIT', 'amount': 100000},
      ],
      'changeId': changeId,
      'providerReference': 'FAKE-CH-$id',
      'failureReason': failureReason,
      'createdAt': createdAt,
      'settledAt': null,
    };

Map<String, dynamic> changeJson({
  String id = 'c1',
  String kind = 'EXTENSION',
  String status = 'PENDING_APPROVAL',
  String requestedBy = 'RENTER',
  int difference = 35000,
  int chargeAmount = 35000,
  int refundAmount = 0,
  String? responseDeadline = '2026-10-20T12:00:00.000Z',
  String? paymentDeadline,
  List<String> actions = const [],
}) =>
    {
      'id': id,
      'kind': kind,
      'status': status,
      'actions': actions,
      'requestedBy': requestedBy,
      'startAt': '2026-11-02T09:00:00.000Z',
      'endAt': '2026-11-05T09:00:00.000Z',
      'options': [],
      'previous': {'startAt': '2026-11-02T09:00:00.000Z', 'endAt': '2026-11-04T09:00:00.000Z', 'options': []},
      'price': {'subtotal': 105000, 'depositAmount': 100000, 'totalAmount': 205000, 'lines': []},
      'difference': difference,
      'chargeAmount': chargeAmount,
      'refundAmount': refundAmount,
      'message': 'Mon vol est décalé.',
      'responseDeadline': responseDeadline,
      'paymentDeadline': paymentDeadline,
      'decidedAt': null,
      'appliedAt': null,
      'createdAt': '2026-10-20T10:00:00.000Z',
    };

/// Readings kept by the booking once the inspection is validated (MFC-08).
Map<String, dynamic> handoverJson({int mileageKm = 85000, int fuel = 75}) => {
      'mileageKm': mileageKm,
      'fuelLevelPercent': fuel,
      'notes': {'OWNER': 'Rayure aile avant'},
      'inspectionId': 'i-CHECK_IN',
      'recordedAt': '2026-11-02T08:50:00.000Z',
    };

Map<String, dynamic> bookingJson({
  String id = bookingId,
  String status = 'PENDING_OWNER',
  String role = 'RENTER',
  List<String> actions = const ['CANCEL'],
  String? responseDeadline = '2026-10-20T12:00:00.000Z',
  String? paymentDeadline,
  List<Map<String, dynamic>> payments = const [],
  List<Map<String, dynamic>> changes = const [],
  Map<String, dynamic>? checkIn,
  Map<String, dynamic>? checkOut,
  String? address,
  String? plateNumber,
  bool instantBooking = false,
  String? refusalReason,
  int paidAmount = 0,
  String? timezone = 'Africa/Porto-Novo',
  List<Map<String, dynamic>>? checkInRequirements,
  List<Map<String, dynamic>>? checkOutRequirements,
  String? checkedOutAt,
  Map<String, dynamic>? delivery,
}) =>
    {
      'id': id,
      'reference': 'WC-7K3M9QXA',
      'status': status,
      'role': role,
      'vehicle': {
        'id': 'v1',
        'brand': 'Toyota',
        'model': 'Corolla',
        'year': 2019,
        'city': 'Cotonou',
        'timezone': timezone,
        'locationLabel': 'Fidjrossè',
        'mainPhotoUrl': null,
        'plateNumber': plateNumber,
        'address': address,
        'handoverStartTime': '08:00',
        'handoverEndTime': '20:00',
      },
      'renter': {'id': 'u1', 'firstName': 'Awa'},
      'owner': {'id': 'u2', 'firstName': 'Koffi'},
      'startAt': '2026-11-02T09:00:00.000Z',
      'endAt': '2026-11-04T09:00:00.000Z',
      'days': 2,
      'delivery': delivery,
      'options': [],
      'instantBooking': instantBooking,
      'renterMessage': 'Bonjour, j’arrive de l’aéroport.',
      'ownerMessage': null,
      'price': priceJson(),
      'quote': bookingQuoteJson()['quote'],
      'cancellation': {
        ...tiersPolicyJson(),
        'cancelledAt': null,
        'cancelledBy': null,
        'reason': null,
        'outcome': null,
      },
      'deadlines': {'response': responseDeadline, 'payment': paymentDeadline},
      'payments': {
        'paidAmount': paidAmount,
        'refundedAmount': 0,
        'refundPendingAmount': 0,
        'items': payments,
      },
      'deposit': {'amount': 100000, 'status': 'HELD', 'retainedAmount': null},
      'checkIn': checkIn,
      'checkOut': checkOut,
      'checkInRequirements': checkInRequirements,
      'checkOutRequirements': checkOutRequirements,
      'dispute': {'openedAt': null, 'reason': null, 'resolvedAt': null},
      'changes': changes,
      'actions': actions,
      'createdAt': '2026-10-20T10:00:00.000Z',
      'acceptedAt': null,
      'refusedAt': null,
      'refusalReason': refusalReason,
      'confirmedAt': null,
      'expiredAt': null,
      'checkedInAt': null,
      'checkedOutAt': checkedOutAt,
      'updatedAt': '2026-10-20T10:00:00.000Z',
    };

Map<String, dynamic> bookingSummaryJson({
  String id = bookingId,
  String status = 'PENDING_OWNER',
  String role = 'RENTER',
  String counterpart = 'Koffi',
  int? ownerPayoutAmount,
  String? deadlineKind,
  String? deadlineAt,
  String? disputeWindowEndsAt,
  int days = 2,
  int? includedKm = 500,
  String? cancelledBy,
  int paidAmount = 0,
  int refundedAmount = 0,
}) =>
    {
      'id': id,
      'reference': 'WC-$id',
      'status': status,
      'role': role,
      'vehicle': {'id': 'v1', 'brand': 'Toyota', 'model': 'Corolla', 'mainPhotoUrl': null},
      'counterpart': {'id': 'u2', 'firstName': counterpart},
      'startAt': '2026-11-02T09:00:00.000Z',
      'endAt': '2026-11-04T09:00:00.000Z',
      'currency': 'XOF',
      'totalAmount': 170000,
      'ownerPayoutAmount': ownerPayoutAmount,
      'days': days,
      'includedKm': includedKm,
      'cancelledBy': cancelledBy,
      'paidAmount': paidAmount,
      'refundedAmount': refundedAmount,
      'deadlineKind': deadlineKind,
      'deadlineAt': deadlineAt,
      'disputeWindowEndsAt': disputeWindowEndsAt,
      'createdAt': '2026-10-20T10:00:00.000Z',
    };

Map<String, dynamic> requirementJson(String code, {bool met = true, String? availableAt, String? message}) => {
      'code': code,
      'met': met,
      'availableAt': ?availableAt,
      'message': message ?? 'Pré-requis $code.',
    };

Map<String, dynamic> bookingPageJson(List<Map<String, dynamic>> items, {int total = -1, int page = 1, int pageSize = 20}) =>
    {'items': items, 'total': total < 0 ? items.length : total, 'page': page, 'pageSize': pageSize};

Map<String, dynamic> estimateJson({bool cancellable = true, int refundPercent = 50, int ownerPenalty = 0}) => {
      'bookingId': bookingId,
      'status': 'CONFIRMED',
      'cancellable': cancellable,
      ...tiersPolicyJson(),
      'hoursBeforeStart': 71,
      'outcome': {
        'refundPercent': refundPercent,
        'refund': {'rental': 35000, 'serviceFee': 0, 'deposit': 100000, 'total': 135000},
        'retained': {'rental': 35000, 'serviceFee': 0, 'total': 35000},
        'ownerPenaltyAmount': ownerPenalty,
      },
    };

Map<String, dynamic> eventJson({String id = 'e1', String type = 'CREATED', String? toStatus = 'PENDING_OWNER'}) => {
      'id': id,
      'type': type,
      'fromStatus': null,
      'toStatus': toStatus,
      'actorId': 'u1',
      'details': <String, dynamic>{},
      'occurredAt': '2026-10-20T10:00:00.000Z',
    };

Map<String, dynamic> deliveryJson({String status = 'PLANNED', String? address = 'Aéroport, vol AF 804'}) => {
      'kind': 'AIRPORT',
      'status': status,
      'distanceKm': 4,
      'fee': 3200,
      'address': address,
      'latitude': null,
      'longitude': null,
      'arrivedAt': null,
      'receivedAt': null,
    };
