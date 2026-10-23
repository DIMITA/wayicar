import '../../search/domain/search_results.dart';
import 'review_models.dart';

/// Default limits of the API (`reviews.commentMinLength`, `reviews.commentMaxLength`). The API
/// decides; the local check only saves a round trip.
const reviewCommentMinLength = 10;
const reviewCommentMaxLength = 1000;
const reviewResponseMaxLength = 1000;

const _ratingWords = {1: 'Très décevant', 2: 'Décevant', 3: 'Correct', 4: 'Bien', 5: 'Excellent'};

String ratingWord(int rating) => _ratingWords[rating] ?? '';

/// « 4,8 », or « — » without reviews.
String averageLabel(double? average) => average == null ? '—' : formatRating(average);

String countLabel(int count) => switch (count) {
  0 => 'Pas encore d’avis',
  1 => '1 avis',
  _ => '$count avis',
};

/// Message shown under the field; null when the text can be sent.
String? commentError(String text) {
  final trimmed = text.trim();
  if (trimmed.isEmpty) return 'Ajoutez un commentaire sur la location.';
  if (trimmed.length < reviewCommentMinLength) {
    return 'Votre commentaire est trop court : décrivez la location en quelques mots.';
  }
  if (trimmed.length > reviewCommentMaxLength) return 'Votre commentaire est trop long.';
  return null;
}

/// The state of one's own review, in words.
String ownStatusLabel(Review review, {required String otherName}) => switch (review.status) {
  ReviewStatus.draft => 'Brouillon',
  ReviewStatus.pending => 'Masqué jusqu’à l’avis de $otherName',
  ReviewStatus.published => 'Publié',
  ReviewStatus.flagged => 'Signalé, en cours d’examen',
  ReviewStatus.hidden => 'Masqué par la modération',
  ReviewStatus.deleted => 'Supprimé par la modération',
};

/// Who rates whom: the renter rates the owner and the vehicle.
String reviewPrompt(ReviewerRole role, String otherName) =>
    role == ReviewerRole.renter ? 'Notez $otherName et son véhicule' : 'Notez $otherName, votre conducteur';
