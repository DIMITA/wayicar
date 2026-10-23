import { ReviewRuleError } from './review-rule-error';

/** MFC-10A §7 et MFC-10C §7 ; « restauré » est un retour à PUBLISHED, tracé au journal. */
export enum ReviewStatus {
  Draft = 'DRAFT',
  /** Envoyé, masqué jusqu'à l'avis de l'autre partie ou l'échéance. */
  Pending = 'PENDING',
  Published = 'PUBLISHED',
  /** Signalé : reste visible pendant l'examen (« sans être supprimé automatiquement »). */
  Flagged = 'FLAGGED',
  Hidden = 'HIDDEN',
  /** Suppression logique : le contenu reste au dossier. */
  Deleted = 'DELETED',
}

const S = ReviewStatus;
const VISIBLE = new Set([S.Published, S.Flagged]);
const HOUR_MS = 3_600_000;

export const isVisible = (status: ReviewStatus) => VISIBLE.has(status);

/** Avis envoyé : publié avec celui de l'autre partie s'il l'attendait, sinon en attente. */
export function onSubmit(otherStatus: ReviewStatus | null): {
  status: ReviewStatus;
  publishBoth: boolean;
} {
  return otherStatus === S.Pending
    ? { status: S.Published, publishBoth: true }
    : { status: S.Pending, publishBoth: false };
}

export const isPublicationDue = (status: ReviewStatus, deadline: Date, now: Date) =>
  status === S.Pending && now >= deadline;

export interface EditRules {
  editWindowHours: number;
  maxEdits: number;
}

/** Une modification, dans un délai court après l'envoi (RG-REV-03, WF-27). */
export function assertEditable(
  review: { status: ReviewStatus; submittedAt: Date | null; editCount: number },
  now: Date,
  rules: EditRules,
): void {
  if (review.status === S.Flagged) throw new ReviewRuleError('REVIEW_UNDER_MODERATION');
  if (review.status !== S.Pending && review.status !== S.Published) {
    throw new ReviewRuleError('REVIEW_NOT_EDITABLE');
  }
  if (review.editCount >= rules.maxEdits) {
    throw new ReviewRuleError('REVIEW_EDIT_LIMIT_REACHED', { max: rules.maxEdits });
  }
  const closesAt = review.submittedAt!.getTime() + rules.editWindowHours * HOUR_MS;
  if (now.getTime() >= closesAt) throw new ReviewRuleError('REVIEW_EDIT_WINDOW_CLOSED');
}

export function assertCanRespond(
  review: { status: ReviewStatus; subjectId: string; responseAt: Date | null },
  userId: string,
): void {
  if (review.subjectId !== userId) throw new ReviewRuleError('REVIEW_RESPONSE_FORBIDDEN');
  if (!isVisible(review.status)) throw new ReviewRuleError('REVIEW_NOT_VISIBLE');
  if (review.responseAt) throw new ReviewRuleError('REVIEW_RESPONSE_EXISTS');
}

export function assertResponseEditable(respondedAt: Date, now: Date, editHours: number): void {
  if (now.getTime() >= respondedAt.getTime() + editHours * HOUR_MS) {
    throw new ReviewRuleError('REVIEW_RESPONSE_EDIT_CLOSED');
  }
}
