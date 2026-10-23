import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/reviews/domain/review_models.dart';
import 'package:wayicar/features/reviews/domain/reviews_repository.dart';

/// Reviews of one booking held in memory, answering as the API does (double blind, one review per
/// party). Every screen gets an empty one through `baseOverrides`.
class FakeReviewsRepository implements ReviewsRepository {
  FakeReviewsRepository({this.booking, this.myReviews = const MyReviews(), this.vehicle});

  /// `GET /bookings/:id/reviews`; null: the API answers « réservation introuvable ».
  Map<String, dynamic>? booking;
  MyReviews myReviews;
  ReviewsPage? vehicle;

  /// The next call fails with this, then the fake answers again.
  AppFailure? nextFailure;
  final List<String> calls = [];
  final List<Map<String, dynamic>> sent = [];
  final List<String> idempotencyKeys = [];

  static const notFound = AppFailure(code: 'BOOKING_NOT_FOUND', message: 'Réservation introuvable.');

  Result<T> _answer<T>(String call, T Function() value) {
    calls.add(call);
    final failure = nextFailure;
    nextFailure = null;
    if (failure != null) return Failure(failure);
    return Success(value());
  }

  Result<BookingReviews> _current(String call) {
    if (booking == null) {
      calls.add(call);
      return const Failure(notFound);
    }
    return _answer(call, () => BookingReviews.fromJson(booking!));
  }

  Map<String, dynamic> get _mine => Map<String, dynamic>.from(booking!['mine'] as Map? ?? {});

  @override
  Future<Result<BookingReviews>> ofBooking(String bookingId) async => _current('ofBooking');

  @override
  Future<Result<BookingReviews>> saveDraft(String bookingId, ReviewDraft draft) async {
    if (nextFailure == null) booking!['mine'] = {..._mine, ...draft.toJson(), 'status': 'DRAFT'};
    sent.add(draft.toJson());
    return _current('saveDraft');
  }

  @override
  Future<Result<BookingReviews>> submit(String bookingId, ReviewDraft draft, {required String idempotencyKey}) async {
    idempotencyKeys.add(idempotencyKey);
    sent.add(draft.toJson());
    if (nextFailure == null) {
      final both = booking!['theirsWaiting'] == true;
      booking!
        ..['mine'] = {..._mine, ...draft.toJson(), 'status': both ? 'PUBLISHED' : 'PENDING', 'canEdit': true}
        ..['canWrite'] = false;
      if (both) {
        booking!['theirsWaiting'] = false;
        booking!['theirs'] = theirsJson();
      }
    }
    return _current('submit');
  }

  @override
  Future<Result<BookingReviews>> edit(String reviewId, ReviewDraft draft) async {
    sent.add(draft.toJson());
    if (nextFailure == null) booking!['mine'] = {..._mine, ...draft.toJson(), 'canEdit': false, 'edited': true};
    return _current('edit');
  }

  @override
  Future<Result<BookingReviews>> respond(String reviewId, String text) async {
    if (nextFailure == null) {
      booking!['theirs'] = {
        ...booking!['theirs'] as Map<String, dynamic>,
        'response': {'text': text},
        'canRespond': false,
      };
    }
    return _current('respond');
  }

  @override
  Future<Result<String>> report(
    String reviewId, {
    required ReportTarget target,
    required ReportReason reason,
    String? details,
    required String idempotencyKey,
  }) async => _answer('report:${reason.apiName}', () => 'SIG-ABC234');

  @override
  Future<Result<ReviewsPage>> ofVehicle(String vehicleId, {int page = 1}) async => _answer(
    'ofVehicle',
    () => vehicle ?? ReviewsPage.fromJson(const {'reputation': {}, 'items': [], 'total': 0, 'page': 1, 'pageSize': 20}),
  );

  @override
  Future<Result<MyReviews>> mine() async => _answer('mine', () => myReviews);
}

Map<String, dynamic> draftJson({String status = 'DRAFT', int? rating, String? comment}) => {
  'id': 'r-mine',
  'authorName': 'Awa K.',
  'authorRole': 'RENTER',
  'status': status,
  'rating': rating,
  'comment': comment,
  'criteria': <String, int>{},
  'mine': true,
  'subjectName': 'Boris S.',
  'bookingId': 'b1',
};

Map<String, dynamic> theirsJson({bool canRespond = true}) => {
  'id': 'r-theirs',
  'authorName': 'Boris S.',
  'authorRole': 'OWNER',
  'status': 'PUBLISHED',
  'rating': 5,
  'comment': 'Conductrice ponctuelle et soigneuse, véhicule rendu propre.',
  'publishedAt': '2026-10-21T10:00:00Z',
  'canRespond': canRespond,
};

/// A finished rental whose review can be written.
Map<String, dynamic> openBookingReviews({bool theirsWaiting = false}) => {
  'role': 'RENTER',
  'deadline': '2026-11-04T10:00:00Z',
  'criteria': ['PUNCTUALITY', 'COMMUNICATION', 'CLEANLINESS', 'VEHICLE_CONDITION', 'LISTING_ACCURACY'],
  'canWrite': true,
  'mine': draftJson(),
  'theirs': null,
  'theirsWaiting': theirsWaiting,
};
