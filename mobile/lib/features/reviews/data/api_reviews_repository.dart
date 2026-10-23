import 'package:dio/dio.dart';

import '../../../core/network/idempotency.dart';
import '../../../core/network/result.dart';
import '../domain/review_models.dart';
import '../domain/reviews_repository.dart';

class ApiReviewsRepository implements ReviewsRepository {
  ApiReviewsRepository({required this._dio});

  final Dio _dio;

  static Map<String, dynamic> _map(Object? data) => data as Map<String, dynamic>;

  Future<Result<BookingReviews>> _booking(Future<Response<dynamic>> Function() call) =>
      guardApi(() async => BookingReviews.fromJson(_map((await call()).data)));

  @override
  Future<Result<BookingReviews>> ofBooking(String bookingId) =>
      _booking(() => _dio.get('/bookings/$bookingId/reviews'));

  @override
  Future<Result<BookingReviews>> saveDraft(String bookingId, ReviewDraft draft) =>
      _booking(() => _dio.put('/bookings/$bookingId/reviews/mine', data: draft.toJson()));

  @override
  Future<Result<BookingReviews>> submit(String bookingId, ReviewDraft draft, {required String idempotencyKey}) =>
      _booking(
        () => _dio.post(
          '/bookings/$bookingId/reviews/mine/submit',
          data: draft.toJson(),
          options: Options(headers: idempotencyHeaders(idempotencyKey)),
        ),
      );

  @override
  Future<Result<BookingReviews>> edit(String reviewId, ReviewDraft draft) =>
      _booking(() => _dio.patch('/reviews/$reviewId', data: draft.toJson()));

  @override
  Future<Result<BookingReviews>> respond(String reviewId, String text) =>
      _booking(() => _dio.post('/reviews/$reviewId/response', data: {'text': text.trim()}));

  @override
  Future<Result<String>> report(
    String reviewId, {
    required ReportTarget target,
    required ReportReason reason,
    String? details,
    required String idempotencyKey,
  }) => guardApi(() async {
    final json = _map(
      (await _dio.post(
        '/reviews/$reviewId/reports',
        data: {
          'target': target.apiName,
          'reason': reason.apiName,
          if (details != null && details.trim().isNotEmpty) 'details': details.trim(),
        },
        options: Options(headers: idempotencyHeaders(idempotencyKey)),
      )).data,
    );
    return json['reference'].toString();
  });

  @override
  Future<Result<ReviewsPage>> ofVehicle(String vehicleId, {int page = 1}) => guardApi(
    () async => ReviewsPage.fromJson(
      _map((await _dio.get('/vehicles/$vehicleId/reviews', queryParameters: {'page': page})).data),
    ),
  );

  @override
  Future<Result<MyReviews>> mine() =>
      guardApi(() async => MyReviews.fromJson(_map((await _dio.get('/me/reviews')).data)));
}
