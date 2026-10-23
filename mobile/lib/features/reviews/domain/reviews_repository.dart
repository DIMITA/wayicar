import '../../../core/network/result.dart';
import 'review_models.dart';

/// The user routes of MFC-10 (docs/api/MFC-10.md).
abstract interface class ReviewsRepository {
  Future<Result<BookingReviews>> ofBooking(String bookingId);

  Future<Result<BookingReviews>> saveDraft(String bookingId, ReviewDraft draft);

  /// [idempotencyKey]: the same one on every retry of the same submission.
  Future<Result<BookingReviews>> submit(String bookingId, ReviewDraft draft, {required String idempotencyKey});

  Future<Result<BookingReviews>> edit(String reviewId, ReviewDraft draft);

  Future<Result<BookingReviews>> respond(String reviewId, String text);

  /// Returns the reference of the case (« SIG-… »).
  Future<Result<String>> report(
    String reviewId, {
    required ReportTarget target,
    required ReportReason reason,
    String? details,
    required String idempotencyKey,
  });

  Future<Result<ReviewsPage>> ofVehicle(String vehicleId, {int page = 1});

  Future<Result<MyReviews>> mine();
}
