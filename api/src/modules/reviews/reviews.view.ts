import { CRITERIA_BY_ROLE } from './domain/review-content';
import { ReviewerRole } from './domain/review-eligibility';
import { isVisible, ReviewStatus } from './domain/review-lifecycle';
import type { Reputation } from './entities/reputation.entity';
import type { ReviewCase } from './entities/review-case.entity';
import type { ReviewEvent } from './entities/review-event.entity';
import type { ReviewReport } from './entities/review-report.entity';
import type { Review } from './entities/review.entity';

/** Avis vu par le public : auteur réduit à son prénom et son initiale (MFC-10 §8 « protection »). */
export function toPublicReview(review: Review, authorName: string) {
  return {
    id: review.id,
    authorName,
    authorRole: review.authorRole,
    rating: review.rating,
    criteria: review.criteria,
    comment: review.comment,
    publishedAt: review.publishedAt,
    edited: review.editCount > 0,
    underReview: review.status === ReviewStatus.Flagged,
    response:
      review.response && isVisible(review.responseStatus ?? ReviewStatus.Hidden)
        ? { text: review.response, at: review.responseAt, edited: review.responseEditedAt !== null }
        : null,
  };
}

/** Avis vu par son auteur : contenu complet, statut et ce qu'il peut encore faire. */
export function toOwnReview(review: Review, now: Date, editWindowHours: number, maxEdits: number) {
  const editableUntil = review.submittedAt
    ? new Date(review.submittedAt.getTime() + editWindowHours * 3_600_000)
    : null;
  return {
    id: review.id,
    status: review.status,
    authorRole: review.authorRole,
    rating: review.rating,
    criteria: review.criteria,
    comment: review.comment,
    deadline: review.deadline,
    submittedAt: review.submittedAt,
    publishedAt: review.publishedAt,
    editCount: review.editCount,
    canEdit:
      (review.status === ReviewStatus.Pending || review.status === ReviewStatus.Published) &&
      review.editCount < maxEdits &&
      editableUntil !== null &&
      now < editableUntil,
    editableUntil,
    response:
      review.response && review.responseStatus !== ReviewStatus.Deleted
        ? { text: review.response, at: review.responseAt, status: review.responseStatus }
        : null,
  };
}

/** Vue d'administration : tout, y compris les contenus masqués et les anomalies. */
export function toAdminReview(review: Review) {
  return {
    ...review,
    criteria: review.criteria,
  };
}

export const criteriaOf = (role: ReviewerRole) => CRITERIA_BY_ROLE[role];

export function toReputationView(reputation: Reputation) {
  return {
    count: reputation.count,
    average: reputation.average,
    weightedScore: reputation.weightedScore,
    distribution: reputation.distribution,
    criteria: reputation.criteria,
    badges: reputation.badges,
    computedAt: reputation.computedAt,
  };
}

export function toCaseView(
  reviewCase: ReviewCase,
  reports: ReviewReport[],
  appealEndsAt: Date | null,
) {
  return {
    id: reviewCase.id,
    reference: reviewCase.reference,
    reviewId: reviewCase.reviewId,
    target: reviewCase.target,
    status: reviewCase.status,
    source: reviewCase.source,
    assigneeId: reviewCase.assigneeId,
    infoRequest: reviewCase.infoRequest,
    decision: reviewCase.decision,
    decisionReason: reviewCase.decisionReason,
    decidedAt: reviewCase.decidedAt,
    sanction: reviewCase.sanction,
    appeals: reviewCase.appeals,
    contestReason: reviewCase.contestReason,
    appealEndsAt,
    closedAt: reviewCase.closedAt,
    createdAt: reviewCase.createdAt,
    reports: reports.map((report) => ({
      id: report.id,
      reason: report.reason,
      details: report.details,
      createdAt: report.createdAt,
    })),
  };
}

export const toEventView = (event: ReviewEvent) => ({
  type: event.type,
  actorRole: event.actorRole,
  details: event.details,
  occurredAt: event.occurredAt,
});

/** « Koffi A. » : prénom et initiale du nom, jamais le nom complet en public. */
export const displayName = (firstName: string, lastName: string) =>
  `${firstName} ${lastName.charAt(0).toUpperCase()}.`;
