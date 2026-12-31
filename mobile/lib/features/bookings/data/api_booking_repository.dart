import 'package:dio/dio.dart';

import '../../../core/network/idempotency.dart';
import '../../../core/network/result.dart';
import '../domain/booking.dart';
import '../domain/booking_codes.dart';
import '../domain/booking_delivery.dart';
import '../domain/booking_repository.dart';

class ApiBookingRepository implements BookingRepository {
  ApiBookingRepository({required this._dio});

  final Dio _dio;

  static String _booking(String id) => '/bookings/$id';

  static String _iso(DateTime instant) => instant.toUtc().toIso8601String();

  static Map<String, dynamic> _map(Object? data) => data as Map<String, dynamic>;

  /// Optional free text: trimmed, left out when empty.
  static Map<String, Object> _text(String key, String? value) {
    final trimmed = value?.trim() ?? '';
    return trimmed.isEmpty ? const {} : {key: trimmed};
  }

  Future<Result<T>> _call<T>(Future<Response<dynamic>> Function() request, T Function(Object? data) parse) =>
      guardApi(() async => parse((await request()).data));

  Future<Result<Booking>> _bookingCall(Future<Response<dynamic>> Function() request) =>
      _call(request, (data) => Booking.fromJson(_map(data)));

  Future<Result<BookingChange>> _changeCall(Future<Response<dynamic>> Function() request) =>
      _call(request, (data) => BookingChange.fromJson(_map(data)));

  @override
  Future<Result<BookingQuote>> quote({
    required String vehicleId,
    required DateTime startAt,
    required DateTime endAt,
    Set<String> options = const {},
    DeliveryRequest? delivery,
    String? promoCode,
  }) =>
      _call(
        () => _dio.post('/bookings/quote', data: {
          'vehicleId': vehicleId,
          'startAt': _iso(startAt),
          'endAt': _iso(endAt),
          'options': options.toList(),
          'delivery': ?delivery?.toJson(),
            'promoCode': ?promoCode,
        }),
        (data) => BookingQuote.fromJson(_map(data)),
      );

  @override
  Future<Result<Booking>> create(BookingDraft draft) => _bookingCall(() => _dio.post('/bookings',
      options: Options(headers: idempotencyHeaders(draft.idempotencyKey ?? newIdempotencyKey())), data: {
        'vehicleId': draft.vehicleId,
        'startAt': _iso(draft.startAt),
        'endAt': _iso(draft.endAt),
        'options': draft.options.toList(),
        'delivery': ?draft.delivery?.toJson(),
        'promoCode': ?draft.promoCode,
        'companyId': ?draft.companyId,
        if (draft.trackerConsent) 'trackerConsent': true,
        ..._text('message', draft.message),
        'acceptRentalTerms': true,
        'expectedTotalAmount': draft.expectedTotalAmount,
      }));

  @override
  Future<Result<Booking>> fetch(String id) => _bookingCall(() => _dio.get(_booking(id)));

  @override
  Future<Result<List<BookingEvent>>> events(String id) => _call(
        () => _dio.get('${_booking(id)}/events'),
        (data) => ((data as List?) ?? const []).map((item) => BookingEvent.fromJson(_map(item))).toList(),
      );

  @override
  Future<Result<BookingPage>> list({
    BookingRole? role,
    List<BookingStatus> statuses = const [],
    required int page,
    required int pageSize,
  }) =>
      _call(
        () => _dio.get('/me/bookings', queryParameters: {
          'role': ?role?.apiName,
          if (statuses.isNotEmpty) 'status': statuses.map((status) => status.apiName).join(','),
          'page': page,
          'pageSize': pageSize,
        }),
        (data) => BookingPage.fromJson(_map(data)),
      );

  @override
  Future<Result<Booking>> accept(String id, {String? message}) =>
      _bookingCall(() => _dio.post('${_booking(id)}/accept', data: _text('message', message)));

  @override
  Future<Result<Booking>> refuse(String id, {RefusalReason? reason, String? message}) =>
      _bookingCall(() => _dio.post('${_booking(id)}/refuse', data: {
            'reason': ?reason?.apiName,
            ..._text('message', message),
          }));

  @override
  Future<Result<BookingPaymentItem>> pay(String id, PaymentRequest request, {String? changeId}) => _call(
        () => _dio.post(
          changeId == null ? '${_booking(id)}/payment' : '${_booking(id)}/changes/$changeId/payment',
          data: {'operator': request.operator.code, 'phone': ?request.phone},
        ),
        (data) => BookingPaymentItem.fromJson(_map(data)),
      );

  @override
  Future<Result<CancellationEstimate>> cancellationEstimate(String id) =>
      _call(() => _dio.get('${_booking(id)}/cancellation'), (data) => CancellationEstimate.fromJson(_map(data)));

  @override
  Future<Result<Booking>> cancel(String id, {required CancellationReason reason, String? message}) =>
      _bookingCall(() => _dio.post('${_booking(id)}/cancel', data: {
            'reason': reason.apiName,
            ..._text('message', message),
          }));

  @override
  Future<Result<Booking>> announceDelivery(String id) =>
      _bookingCall(() => _dio.post('${_booking(id)}/delivery/arrived'));

  @override
  Future<Result<Booking>> confirmDelivery(String id) =>
      _bookingCall(() => _dio.post('${_booking(id)}/delivery/confirm'));

  @override
  Future<Result<BookingChange>> requestChange(String id, {DateTime? startAt, DateTime? endAt, String? message}) =>
      _changeCall(() => _dio.post('${_booking(id)}/changes', data: {
            if (startAt != null) 'startAt': _iso(startAt),
            if (endAt != null) 'endAt': _iso(endAt),
            ..._text('message', message),
          }));

  @override
  Future<Result<BookingChange>> acceptChange(String id, String changeId) =>
      _changeCall(() => _dio.post('${_booking(id)}/changes/$changeId/accept'));

  @override
  Future<Result<BookingChange>> refuseChange(String id, String changeId) =>
      _changeCall(() => _dio.post('${_booking(id)}/changes/$changeId/refuse'));

  @override
  Future<Result<BookingChange>> withdrawChange(String id, String changeId) =>
      _changeCall(() => _dio.post('${_booking(id)}/changes/$changeId/withdraw'));

  @override
  Future<Result<Booking>> openDispute(
    String id, {
    required DisputeReason reason,
    required String description,
    int? claimedAmount,
  }) =>
      _bookingCall(() => _dio.post('${_booking(id)}/disputes', data: {
            'reason': reason.apiName,
            'description': description.trim(),
            'claimedAmount': ?claimedAmount,
          }));
}
