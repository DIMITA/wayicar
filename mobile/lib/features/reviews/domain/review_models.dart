import 'package:flutter/foundation.dart';

import '../../../shared/models/paged_result.dart';

DateTime? _instant(Object? value) => value == null ? null : DateTime.tryParse(value.toString());

Map<String, dynamic> _map(Object? value) => value is Map<String, dynamic> ? value : const {};

List<Map<String, dynamic>> _list(Object? value) =>
    value is List ? value.whereType<Map<String, dynamic>>().toList() : const [];

/// MFC-10B §4; « expérience globale » is the main rating.
enum ReviewCriterion {
  punctuality('PUNCTUALITY', 'Ponctualité'),
  communication('COMMUNICATION', 'Communication'),
  conditionsRespect('CONDITIONS_RESPECT', 'Respect des conditions'),
  cleanliness('CLEANLINESS', 'Propreté'),
  vehicleCondition('VEHICLE_CONDITION', 'État du véhicule'),
  listingAccuracy('LISTING_ACCURACY', 'Conformité de l’annonce');

  const ReviewCriterion(this.apiName, this.label);

  final String apiName;
  final String label;

  static ReviewCriterion? fromApi(Object? value) {
    for (final criterion in values) {
      if (criterion.apiName == value) return criterion;
    }
    return null;
  }
}

/// MFC-10A §7 and 10C §7.
enum ReviewStatus {
  draft('DRAFT'),
  pending('PENDING'),
  published('PUBLISHED'),
  flagged('FLAGGED'),
  hidden('HIDDEN'),
  deleted('DELETED');

  const ReviewStatus(this.apiName);

  final String apiName;

  static ReviewStatus fromApi(Object? value) =>
      values.firstWhere((status) => status.apiName == value, orElse: () => draft);
}

enum ReviewerRole {
  renter('RENTER'),
  owner('OWNER');

  const ReviewerRole(this.apiName);

  final String apiName;

  static ReviewerRole? fromApi(Object? value) => switch (value) {
    'RENTER' => renter,
    'OWNER' => owner,
    _ => null,
  };
}

/// Trust badges (D-073).
enum ReputationBadge {
  verifiedHost('VERIFIED_HOST', 'Hôte vérifié'),
  founderHost('FOUNDER_HOST', 'Hôte fondateur'),
  superHost('SUPER_HOST', 'Super Hôte'),
  fastResponder('FAST_RESPONDER', 'Réponse rapide'),
  reliableDriver('RELIABLE_DRIVER', 'Conducteur fiable'),
  premiumVehicle('PREMIUM_VEHICLE', 'Véhicule premium');

  const ReputationBadge(this.apiName, this.label);

  final String apiName;
  final String label;

  static ReputationBadge? fromApi(Object? value) {
    for (final badge in values) {
      if (badge.apiName == value) return badge;
    }
    return null;
  }
}

/// MFC-10D §4; ANOMALY is left to the automatic detection.
enum ReportReason {
  fakeReview('FAKE_REVIEW', 'Faux avis'),
  offensive('OFFENSIVE', 'Propos offensants ou haineux'),
  defamation('DEFAMATION', 'Diffamation'),
  personalData('PERSONAL_DATA', 'Informations personnelles'),
  harassment('HARASSMENT', 'Menaces ou harcèlement'),
  conflictOfInterest('CONFLICT_OF_INTEREST', 'Conflit d’intérêts'),
  spam('SPAM', 'Spam'),
  illegal('ILLEGAL', 'Contenu illégal');

  const ReportReason(this.apiName, this.label);

  final String apiName;
  final String label;
}

enum ReportTarget {
  review('REVIEW'),
  response('RESPONSE');

  const ReportTarget(this.apiName);

  final String apiName;
}

Map<ReviewCriterion, int> _criteria(Object? value) => {
  for (final entry in _map(value).entries)
    if (ReviewCriterion.fromApi(entry.key) case final criterion? when entry.value is num)
      criterion: (entry.value as num).toInt(),
};

@immutable
class ReviewResponse {
  const ReviewResponse({required this.text, this.at});

  factory ReviewResponse.fromJson(Map<String, dynamic> json) =>
      ReviewResponse(text: json['text']?.toString() ?? '', at: _instant(json['at']));

  final String text;
  final DateTime? at;
}

/// A review, as the API shows it to the public or to a party of the rental.
@immutable
class Review {
  const Review({
    required this.id,
    required this.authorName,
    required this.authorRole,
    required this.rating,
    this.criteria = const {},
    this.comment,
    this.publishedAt,
    this.edited = false,
    this.response,
    this.status = ReviewStatus.published,
    this.mine = false,
    this.bookingId,
    this.subjectName,
    this.deadline,
    this.canEdit = false,
    this.editableUntil,
    this.canRespond = false,
  });

  factory Review.fromJson(Map<String, dynamic> json) => Review(
    id: json['id'].toString(),
    authorName: json['authorName']?.toString() ?? '',
    authorRole: ReviewerRole.fromApi(json['authorRole']) ?? ReviewerRole.renter,
    rating: (json['rating'] as num?)?.toInt(),
    criteria: _criteria(json['criteria']),
    comment: json['comment']?.toString(),
    publishedAt: _instant(json['publishedAt']),
    edited: json['edited'] == true,
    response: json['response'] is Map<String, dynamic>
        ? ReviewResponse.fromJson(json['response'] as Map<String, dynamic>)
        : null,
    status: json.containsKey('status') ? ReviewStatus.fromApi(json['status']) : ReviewStatus.published,
    mine: json['mine'] == true,
    bookingId: json['bookingId']?.toString(),
    subjectName: json['subjectName']?.toString(),
    deadline: _instant(json['deadline']),
    canEdit: json['canEdit'] == true,
    editableUntil: _instant(json['editableUntil']),
    canRespond: json['canRespond'] == true,
  );

  final String id;
  final String authorName;
  final ReviewerRole authorRole;

  /// Null for a draft without a rating.
  final int? rating;
  final Map<ReviewCriterion, int> criteria;
  final String? comment;
  final DateTime? publishedAt;
  final bool edited;
  final ReviewResponse? response;
  final ReviewStatus status;
  final bool mine;
  final String? bookingId;
  final String? subjectName;
  final DateTime? deadline;
  final bool canEdit;
  final DateTime? editableUntil;
  final bool canRespond;
}

/// The reviews of a booking seen by one party (double blind, WF-27).
@immutable
class BookingReviews {
  const BookingReviews({
    required this.role,
    this.deadline,
    this.criteria = const [],
    this.canWrite = false,
    this.mine,
    this.theirs,
    this.theirsWaiting = false,
  });

  factory BookingReviews.fromJson(Map<String, dynamic> json) => BookingReviews(
    role: ReviewerRole.fromApi(json['role']) ?? ReviewerRole.renter,
    deadline: _instant(json['deadline']),
    criteria: [
      for (final value in json['criteria'] is List ? json['criteria'] as List : const [])
        ?ReviewCriterion.fromApi(value),
    ],
    canWrite: json['canWrite'] == true,
    mine: json['mine'] is Map<String, dynamic> ? Review.fromJson(json['mine'] as Map<String, dynamic>) : null,
    theirs: json['theirs'] is Map<String, dynamic> ? Review.fromJson(json['theirs'] as Map<String, dynamic>) : null,
    theirsWaiting: json['theirsWaiting'] == true,
  );

  final ReviewerRole role;
  final DateTime? deadline;
  final List<ReviewCriterion> criteria;
  final bool canWrite;
  final Review? mine;
  final Review? theirs;

  /// The other party sent theirs, still hidden.
  final bool theirsWaiting;

  /// Sent or published: no longer rewritten, only edited (once).
  bool get submitted => mine != null && mine!.status != ReviewStatus.draft;
}

@immutable
class Reputation {
  const Reputation({
    this.count = 0,
    this.average,
    this.distribution = const {},
    this.criteria = const {},
    this.badges = const [],
  });

  factory Reputation.fromJson(Map<String, dynamic> json) => Reputation(
    count: (json['count'] as num?)?.toInt() ?? 0,
    average: (json['average'] as num?)?.toDouble(),
    distribution: {
      for (final entry in _map(json['distribution']).entries)
        ?int.tryParse(entry.key): (entry.value as num?)?.toInt() ?? 0,
    },
    criteria: {
      for (final entry in _map(json['criteria']).entries)
        ?ReviewCriterion.fromApi(entry.key): (_map(entry.value)['average'] as num?)?.toDouble() ?? 0,
    },
    badges: [
      for (final value in json['badges'] is List ? json['badges'] as List : const []) ?ReputationBadge.fromApi(value),
    ],
  );

  static const empty = Reputation();

  final int count;
  final double? average;

  /// Number of reviews per number of stars, 1 to 5.
  final Map<int, int> distribution;
  final Map<ReviewCriterion, double> criteria;
  final List<ReputationBadge> badges;
}

/// A page of public reviews and the reputation that sums them up.
@immutable
class ReviewsPage {
  const ReviewsPage({required this.reputation, required this.page});

  factory ReviewsPage.fromJson(Map<String, dynamic> json) => ReviewsPage(
    reputation: Reputation.fromJson(_map(json['reputation'])),
    page: PagedResult.fromJson(json, Review.fromJson),
  );

  final Reputation reputation;
  final PagedResult<Review> page;
}

/// « Avis et réputation » screen (ECR-15, MFC-10E).
@immutable
class MyReviews {
  const MyReviews({
    this.pending = const [],
    this.given = const [],
    this.received = const [],
    this.asOwner = Reputation.empty,
    this.asRenter = Reputation.empty,
    this.rentals = 0,
    this.cancellations = 0,
  });

  factory MyReviews.fromJson(Map<String, dynamic> json) {
    final reputation = _map(json['reputation']);
    final stats = _map(json['stats']);
    return MyReviews(
      pending: _list(json['pending']).map(Review.fromJson).toList(),
      given: _list(json['given']).map(Review.fromJson).toList(),
      received: _list(json['received']).map(Review.fromJson).toList(),
      asOwner: Reputation.fromJson(_map(reputation['owner'])),
      asRenter: Reputation.fromJson(_map(reputation['renter'])),
      rentals: (stats['rentals'] as num?)?.toInt() ?? 0,
      cancellations: (stats['cancellations'] as num?)?.toInt() ?? 0,
    );
  }

  final List<Review> pending;
  final List<Review> given;
  final List<Review> received;
  final Reputation asOwner;
  final Reputation asRenter;
  final int rentals;
  final int cancellations;
}

/// What the person writes; absent fields stay as they are.
@immutable
class ReviewDraft {
  const ReviewDraft({this.rating, this.criteria = const {}, this.comment});

  final int? rating;
  final Map<ReviewCriterion, int> criteria;
  final String? comment;

  Map<String, dynamic> toJson() => {
    'rating': ?rating,
    'criteria': {for (final entry in criteria.entries) entry.key.apiName: entry.value},
    if (comment case final comment?) 'comment': comment.trim(),
  };
}
