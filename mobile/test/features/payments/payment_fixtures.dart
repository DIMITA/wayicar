/// JSON bodies of docs/api/MFC-06.md.
library;

const paymentBookingId = 'b1';

Map<String, dynamic> transactionJson({
  String id = 't1',
  String type = 'CHARGE',
  String status = 'SUCCEEDED',
  String state = 'SUCCEEDED',
  int amount = 120000,
  String? bookingId = paymentBookingId,
  String? bookingReference = 'WC-7K3M9QXA',
  String? operator = 'MTN',
  String? phoneMasked = '+229 01 ** ** 00 01',
  String? providerReference = 'FAKE-CH-1',
  String? failureReason,
  String occurredAt = '2026-10-20T10:05:00.000Z',
}) =>
    {
      'id': id,
      'type': type,
      'status': status,
      'state': state,
      'amount': amount,
      'currency': 'XOF',
      'bookingId': bookingId,
      'bookingReference': bookingReference,
      'operator': operator,
      'phoneMasked': phoneMasked,
      'providerReference': providerReference,
      'failureReason': failureReason,
      'occurredAt': occurredAt,
    };

Map<String, dynamic> pageJson(List<Map<String, dynamic>> items, {int? total, int page = 1, int pageSize = 20}) => {
      'items': items,
      'total': total ?? items.length,
      'page': page,
      'pageSize': pageSize,
    };

Map<String, dynamic> chargeJson({String status = 'SUCCEEDED', String state = 'SUCCEEDED', String? failureReason}) => {
      'id': 'ch1',
      'paymentId': 'p1',
      'bookingId': paymentBookingId,
      'purpose': 'BOOKING',
      'status': status,
      'state': state,
      'amount': 120000,
      'refundedAmount': 85000,
      'currency': 'XOF',
      'lines': [
        {'kind': 'RENTAL', 'amount': 70000},
        {'kind': 'DEPOSIT', 'amount': 50000},
      ],
      'method': 'MOBILE_MONEY',
      'operator': 'MTN',
      'phoneMasked': '+229 01 ** ** 00 01',
      'providerReference': 'FAKE-CH-1',
      'checkoutUrl': null,
      'expiresAt': '2026-10-20T10:45:00.000Z',
      'failureReason': failureReason,
      'createdAt': '2026-10-20T10:05:00.000Z',
      'succeededAt': '2026-10-20T10:06:00.000Z',
      'closedAt': null,
    };

Map<String, dynamic> refundJson({
  String id = 'r1',
  String kind = 'REFUND',
  String status = 'REFUNDED',
  String state = 'SUCCEEDED',
  int amount = 35000,
  String? failureReason,
  String? completedAt = '2026-10-22T09:00:00.000Z',
}) =>
    {
      'id': id,
      'paymentId': 'p2',
      'bookingId': paymentBookingId,
      'kind': kind,
      'status': status,
      'state': state,
      'amount': amount,
      'currency': 'XOF',
      'lines': [
        {'kind': kind == 'REFUND' ? 'RENTAL' : 'DEPOSIT', 'amount': amount},
      ],
      'depositAmount': kind == 'REFUND' ? 0 : amount,
      'retainedAmount': 0,
      'reason': 'CANCELLED_BY_RENTER',
      'failureReason': failureReason,
      'parts': [],
      'createdAt': '2026-10-21T09:00:00.000Z',
      'completedAt': completedAt,
    };

/// Renter view: no `platform` nor `owner`.
Map<String, dynamic> renterFinancialsJson({
  List<Map<String, dynamic>>? refunds,
  int depositHeld = 0,
  int depositReleased = 50000,
  int depositRetained = 0,
}) =>
    {
      'bookingId': paymentBookingId,
      'reference': 'WC-7K3M9QXA',
      'currency': 'XOF',
      'collected': {'rental': 70000, 'serviceFee': 0, 'deposit': 50000, 'total': 120000},
      'refunded': {'rental': 35000, 'serviceFee': 0, 'deposit': 50000, 'total': 85000},
      'deposit': {'collected': 50000, 'released': depositReleased, 'retained': depositRetained, 'held': depositHeld},
      'charges': [chargeJson()],
      'refunds': refunds ?? [refundJson(), refundJson(id: 'r2', kind: 'DEPOSIT_SETTLEMENT', amount: 50000)],
    };

/// Owner view: no `charges` nor `refunds` (02_Modules §6).
Map<String, dynamic> ownerFinancialsJson() => {
      'bookingId': paymentBookingId,
      'reference': 'WC-7K3M9QXA',
      'currency': 'XOF',
      'collected': {'rental': 70000, 'serviceFee': 0, 'deposit': 50000, 'total': 120000},
      'refunded': {'rental': 35000, 'serviceFee': 0, 'deposit': 50000, 'total': 85000},
      'deposit': {'collected': 50000, 'released': 50000, 'retained': 0, 'held': 0},
      'platform': {'commission': 8750, 'serviceFee': 0},
      'owner': {'earned': 26250, 'providerFee': 1330, 'depositRetained': 0, 'paidOut': 0, 'balance': 24920},
    };

Map<String, dynamic> receiptJson({
  String id = 'rc1',
  String number = 'RP-2026-000001',
  String type = 'PAYMENT_RECEIPT',
  int amount = 120000,
  List<Map<String, dynamic>>? lines,
  List<Map<String, dynamic>>? items,
  String? bookingReference = 'WC-7K3M9QXA',
}) =>
    {
      'id': id,
      'number': number,
      'type': type,
      'bookingId': type == 'PAYOUT_STATEMENT' ? null : paymentBookingId,
      'amount': amount,
      'currency': 'XOF',
      'issuer': 'Wayicar',
      'issuedAt': '2026-10-20T10:06:00.000Z',
      'details': {
        'bookingReference': bookingReference,
        'lines': lines ??
            [
              {'kind': 'RENTAL', 'amount': 70000},
              {'kind': 'DEPOSIT', 'amount': 50000},
            ],
        'method': 'MOBILE_MONEY',
        'operator': 'MTN',
        'phoneMasked': '+229 01 ** ** 00 01',
        'providerReference': 'FAKE-CH-1',
        'items': ?items,
      },
    };

Map<String, dynamic> payoutAccountJson({String operator = 'MTN', String holderName = 'Koffi Mensah'}) => {
      'method': 'MOBILE_MONEY',
      'operator': operator,
      'phoneMasked': '+229 01 ** ** 00 02',
      'holderName': holderName,
      'updatedAt': '2026-10-19T08:00:00.000Z',
    };

Map<String, dynamic> payoutJson({
  String id = 'po1',
  String status = 'PAID',
  String state = 'SUCCEEDED',
  int amount = 52500,
  List<String> blockers = const [],
  String? failureReason,
}) =>
    {
      'id': id,
      'ownerId': 'u2',
      'status': status,
      'state': state,
      'amount': amount,
      'currency': 'XOF',
      'items': [
        {'bookingId': paymentBookingId, 'bookingReference': 'WC-7K3M9QXA', 'amount': amount},
      ],
      'blockers': blockers,
      'operator': 'MTN',
      'phoneMasked': '+229 01 ** ** 00 02',
      'providerReference': status == 'HELD' ? null : 'FAKE-PO-1',
      'failureReason': failureReason,
      'createdAt': '2026-10-21T10:00:00.000Z',
      'submittedAt': '2026-10-21T10:00:05.000Z',
      'completedAt': status == 'PAID' ? '2026-10-21T10:01:00.000Z' : null,
    };

Map<String, dynamic> overviewJson({
  int available = 52500,
  int pending = 0,
  List<String> blockers = const [],
  List<Map<String, dynamic>>? earnings,
  Map<String, dynamic>? openPayout,
}) =>
    {
      'currency': 'XOF',
      'availableAmount': available,
      'pendingAmount': pending,
      'blockers': blockers,
      'earnings': earnings ??
          [
            {'bookingId': paymentBookingId, 'reference': 'WC-7K3M9QXA', 'balance': 52500, 'wait': null},
          ],
      'openPayout': openPayout,
    };

/// `GET /me/payments/transactions/:id`: the history item plus `details`.
Map<String, dynamic> transactionDetailJson({
  String id = 't1',
  String type = 'CHARGE',
  String status = 'SUCCEEDED',
  String state = 'SUCCEEDED',
  Map<String, dynamic>? details,
}) => {
  ...transactionJson(
    id: id,
    type: type,
    status: status,
    state: state,
    operator: type == 'CHARGE' ? 'MTN' : null,
    phoneMasked: type == 'CHARGE' ? '+229 01 ** ** 00 01' : null,
    bookingId: type == 'PAYOUT' ? null : paymentBookingId,
    bookingReference: type == 'PAYOUT' ? null : 'WC-7K3M9QXA',
  ),
  'details':
      details ??
      {
        'lines': [
          {'kind': 'RENTAL', 'amount': 70000},
          {'kind': 'DEPOSIT', 'amount': 50000},
        ],
        'method': 'MOBILE_MONEY',
        'refundedAmount': 0,
        'succeededAt': '2026-10-20T10:06:00.000Z',
      },
};
