import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/idempotency.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/reviews/data/api_reviews_repository.dart';
import 'package:wayicar/features/reviews/domain/review_models.dart';

import '../../helpers/fake_http_adapter.dart';

T valueOf<T>(Result<T> result) => (result as Success<T>).value;

void main() {
  late FakeHttpAdapter adapter;
  late ApiReviewsRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiReviewsRepository(dio: fakeDio(adapter));
  });

  RequestOptions last() => adapter.requests.last;

  test('reads the reviews of a booking, the other party masked before publication', () async {
    adapter.enqueueJson(200, {
      'role': 'RENTER',
      'deadline': '2026-11-04T10:00:00Z',
      'criteria': ['PUNCTUALITY', 'COMMUNICATION'],
      'canWrite': false,
      'mine': {'id': 'r1', 'authorName': 'Awa K.', 'status': 'PENDING', 'rating': 5},
      'theirs': null,
      'theirsWaiting': false,
    });
    final reviews = valueOf(await repository.ofBooking('b1'));
    expect([last().method, last().path], ['GET', '/bookings/b1/reviews']);
    expect(reviews.submitted, isTrue);
    expect(reviews.mine!.status, ReviewStatus.pending);
    expect(reviews.theirs, isNull);
  });

  test('sends the draft, then the review with an idempotency key', () async {
    adapter
      ..enqueueJson(200, {'role': 'RENTER', 'canWrite': true})
      ..enqueueJson(200, {'role': 'RENTER', 'canWrite': false});
    await repository.saveDraft('b1', const ReviewDraft(rating: 4, comment: 'Brouillon'));
    expect([last().method, last().path], ['PUT', '/bookings/b1/reviews/mine']);
    expect(last().data, {'rating': 4, 'criteria': <String, int>{}, 'comment': 'Brouillon'});
    await repository.submit(
      'b1',
      const ReviewDraft(rating: 5, criteria: {ReviewCriterion.communication: 5}, comment: 'Très bien'),
      idempotencyKey: 'k-1',
    );
    expect([last().method, last().path], ['POST', '/bookings/b1/reviews/mine/submit']);
    expect(last().headers[idempotencyHeader], 'k-1');
    expect(last().data, {
      'rating': 5,
      'criteria': {'COMMUNICATION': 5},
      'comment': 'Très bien',
    });
  });

  test('edits, answers and reports', () async {
    adapter
      ..enqueueJson(200, {'role': 'RENTER'})
      ..enqueueJson(200, {'role': 'OWNER'})
      ..enqueueJson(201, {'reference': 'SIG-ABC234', 'status': 'OPEN'});
    await repository.edit('r1', const ReviewDraft(rating: 4));
    expect([last().method, last().path], ['PATCH', '/reviews/r1']);
    await repository.respond('r1', '  Merci !  ');
    expect(
      [last().method, last().path, last().data],
      [
        'POST',
        '/reviews/r1/response',
        {'text': 'Merci !'},
      ],
    );
    final reference = valueOf(
      await repository.report(
        'r1',
        target: ReportTarget.response,
        reason: ReportReason.offensive,
        details: '  ',
        idempotencyKey: 'k-2',
      ),
    );
    expect(reference, 'SIG-ABC234');
    expect(last().data, {'target': 'RESPONSE', 'reason': 'OFFENSIVE'});
    expect(last().headers[idempotencyHeader], 'k-2');
  });

  test('reads the vehicle reviews and its reputation', () async {
    adapter.enqueueJson(200, {
      'reputation': {
        'count': 2,
        'average': 4.5,
        'distribution': {'4': 1, '5': 1},
        'badges': [],
      },
      'items': [
        {'id': 'r1', 'authorName': 'Awa K.', 'rating': 5, 'comment': 'Parfait', 'publishedAt': '2026-10-20T10:00:00Z'},
      ],
      'total': 2,
      'page': 1,
      'pageSize': 20,
    });
    final page = valueOf(await repository.ofVehicle('v1', page: 2));
    expect(
      [last().path, last().queryParameters],
      [
        '/vehicles/v1/reviews',
        {'page': 2},
      ],
    );
    expect(page.reputation.average, 4.5);
    expect(page.page.items.single.authorName, 'Awa K.');
    expect(page.page.total, 2);
  });

  test('reads mine: to give, received, given, reputation and figures', () async {
    adapter.enqueueJson(200, {
      'pending': [
        {'id': 'd1', 'authorName': 'Awa K.', 'status': 'DRAFT', 'mine': true, 'bookingId': 'b1'},
      ],
      'given': [],
      'received': [
        {'id': 'r1', 'authorName': 'Boris S.', 'status': 'PUBLISHED', 'rating': 4, 'canRespond': true},
      ],
      'reputation': {
        'owner': {'count': 0},
        'renter': {'count': 1, 'average': 4},
      },
      'stats': {'rentals': 3, 'cancellations': 0},
    });
    final mine = valueOf(await repository.mine());
    expect([last().method, last().path], ['GET', '/me/reviews']);
    expect(mine.pending.single.bookingId, 'b1');
    expect(mine.received.single.canRespond, isTrue);
    expect(mine.asRenter.average, 4);
    expect([mine.rentals, mine.cancellations], [3, 0]);
  });

  test('turns the API errors into failures', () async {
    adapter.enqueue((options) async => jsonBody(409, {'code': 'REVIEW_WINDOW_CLOSED', 'message': 'Délai dépassé.'}));
    final result = await repository.submit('b1', const ReviewDraft(rating: 5), idempotencyKey: 'k');
    expect((result as Failure).failure.code, 'REVIEW_WINDOW_CLOSED');
  });
}
