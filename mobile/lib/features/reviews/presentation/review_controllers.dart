import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/idempotency.dart';
import '../../../core/network/result.dart';
import '../../../shared/state/offline_guard.dart';
import '../data/reviews_providers.dart';
import '../domain/review_models.dart';
import '../domain/reviews_repository.dart';

/// The reviews of a booking (MFC-10A, 10C). Each action returns the new state. A submission keeps
/// its idempotency key until it goes through, so a retry never publishes twice.
class BookingReviewsController extends AsyncNotifier<BookingReviews> {
  BookingReviewsController(this.bookingId);

  final String bookingId;
  String? _submitKey;

  ReviewsRepository get _repository => ref.read(reviewsRepositoryProvider);

  @override
  Future<BookingReviews> build() async => switch (await _repository.ofBooking(bookingId)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };

  Future<AppFailure?> saveDraft(ReviewDraft draft) => _apply(() => _repository.saveDraft(bookingId, draft));

  Future<AppFailure?> submit(ReviewDraft draft) async {
    final key = _submitKey ??= newIdempotencyKey();
    final failure = await _apply(() => _repository.submit(bookingId, draft, idempotencyKey: key));
    if (failure == null || !failure.isNetwork) _submitKey = null;
    return failure;
  }

  Future<AppFailure?> edit(String reviewId, ReviewDraft draft) => _apply(() => _repository.edit(reviewId, draft));

  Future<AppFailure?> respond(String reviewId, String text) => _apply(() => _repository.respond(reviewId, text));

  Future<Result<String>> report(String reviewId, ReportTarget target, ReportReason reason, String? details) async {
    if (offlineGuard(ref) case final offline?) return Failure(offline);
    return _repository.report(
      reviewId,
      target: target,
      reason: reason,
      details: details,
      idempotencyKey: newIdempotencyKey(),
    );
  }

  Future<AppFailure?> _apply(Future<Result<BookingReviews>> Function() call) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(value);
        ref.invalidate(myReviewsProvider);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }
}

final bookingReviewsProvider = AsyncNotifierProvider.family<BookingReviewsController, BookingReviews, String>(
  BookingReviewsController.new,
);

/// « Avis et réputation » screen (ECR-15).
final myReviewsProvider = FutureProvider.autoDispose<MyReviews>((ref) async {
  return switch (await ref.watch(reviewsRepositoryProvider).mine()) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});

/// Latest reviews of a vehicle and its reputation (vehicle sheet, ECR-08).
final vehicleReviewsProvider = FutureProvider.autoDispose.family<ReviewsPage, String>((ref, vehicleId) async {
  return switch (await ref.watch(reviewsRepositoryProvider).ofVehicle(vehicleId)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});
