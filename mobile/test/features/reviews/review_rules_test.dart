import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/reviews/domain/review_models.dart';
import 'package:wayicar/features/reviews/domain/review_rules.dart';

void main() {
  test('reads a reputation, ignoring unknown criteria and badges', () {
    final reputation = Reputation.fromJson(const {
      'count': 3,
      'average': 4.67,
      'distribution': {'1': 0, '2': 0, '3': 0, '4': 1, '5': 2},
      'criteria': {
        'COMMUNICATION': {'average': 4.5, 'count': 2},
        'FUTURE': {'average': 1, 'count': 1},
      },
      'badges': ['SUPER_HOST', 'FOUNDER'],
    });
    expect(reputation.count, 3);
    expect(reputation.distribution[5], 2);
    expect(reputation.criteria, {ReviewCriterion.communication: 4.5});
    expect(reputation.badges, [ReputationBadge.superHost]);
    expect(averageLabel(reputation.average), '4,7');
    expect(averageLabel(null), '—');
  });

  test('a draft sends only what is set, comment trimmed', () {
    expect(
      const ReviewDraft(rating: 4, criteria: {ReviewCriterion.cleanliness: 5}, comment: '  Très bien  ').toJson(),
      {
        'rating': 4,
        'criteria': {'CLEANLINESS': 5},
        'comment': 'Très bien',
      },
    );
    expect(const ReviewDraft().toJson(), {'criteria': <String, int>{}});
  });

  test('the comment check mirrors the API limits', () {
    expect(commentError('  '), 'Ajoutez un commentaire sur la location.');
    expect(commentError('Bien.'), contains('trop court'));
    expect(commentError('a' * 1001), 'Votre commentaire est trop long.');
    expect(commentError('Véhicule propre et conforme.'), isNull);
  });

  test('labels', () {
    expect(countLabel(0), 'Pas encore d’avis');
    expect(countLabel(1), '1 avis');
    expect(countLabel(12), '12 avis');
    expect(ratingWord(5), 'Excellent');
    expect(reviewPrompt(ReviewerRole.renter, 'Boris S.'), 'Notez Boris S. et son véhicule');
    final pending = Review.fromJson(const {'id': 'r', 'authorName': 'Awa K.', 'status': 'PENDING', 'rating': 5});
    expect(ownStatusLabel(pending, otherName: 'Boris S.'), 'Masqué jusqu’à l’avis de Boris S.');
  });

  test('the booking view tells a submitted review from a draft', () {
    final open = BookingReviews.fromJson(const {
      'role': 'OWNER',
      'canWrite': true,
      'criteria': ['PUNCTUALITY', 'CONDITIONS_RESPECT'],
      'mine': {'id': 'r', 'authorName': 'Boris S.', 'status': 'DRAFT'},
      'theirsWaiting': true,
    });
    expect(open.role, ReviewerRole.owner);
    expect(open.criteria, [ReviewCriterion.punctuality, ReviewCriterion.conditionsRespect]);
    expect(open.submitted, isFalse);
    expect(open.theirsWaiting, isTrue);
  });
}
