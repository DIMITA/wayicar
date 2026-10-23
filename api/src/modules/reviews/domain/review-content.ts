import { ReviewerRole } from './review-eligibility';
import { ReviewRuleError } from './review-rule-error';

/** Critères de notation (MFC-10B §4) ; « expérience globale » est la note principale. */
export enum ReviewCriterion {
  Punctuality = 'PUNCTUALITY',
  Communication = 'COMMUNICATION',
  ConditionsRespect = 'CONDITIONS_RESPECT',
  Cleanliness = 'CLEANLINESS',
  VehicleCondition = 'VEHICLE_CONDITION',
  ListingAccuracy = 'LISTING_ACCURACY',
}

const C = ReviewCriterion;

/** Le locataire note le propriétaire et le véhicule, le propriétaire note le conducteur. */
export const CRITERIA_BY_ROLE: Record<ReviewerRole, ReviewCriterion[]> = {
  [ReviewerRole.Renter]: [
    C.Punctuality,
    C.Communication,
    C.Cleanliness,
    C.VehicleCondition,
    C.ListingAccuracy,
  ],
  [ReviewerRole.Owner]: [C.Punctuality, C.Communication, C.ConditionsRespect, C.Cleanliness],
};

/** Critères qui décrivent le véhicule plutôt que son propriétaire. */
export const VEHICLE_CRITERIA = [C.Cleanliness, C.VehicleCondition, C.ListingAccuracy];

export const MIN_RATING = 1;
export const MAX_RATING = 5;

export type CriteriaRatings = Partial<Record<ReviewCriterion, number>>;

export interface ReviewInput {
  rating?: number | null;
  criteria?: Record<string, number> | null;
  comment?: string | null;
}

export interface ReviewContent {
  rating: number;
  criteria: CriteriaRatings;
  comment: string;
}

export interface ReviewDraft {
  rating: number | null;
  criteria: CriteriaRatings;
  comment: string | null;
}

export interface ContentLimits {
  commentMinLength: number;
  commentMaxLength: number;
  blockedTerms: string[];
}

export type ForbiddenReason = 'OFFENSIVE' | 'PERSONAL_DATA' | 'LINK';

const isStar = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= MIN_RATING &&
  value <= MAX_RATING;

function rating(value: number | null | undefined): number | null {
  if (value === undefined || value === null) return null;
  if (!isStar(value)) throw new ReviewRuleError('REVIEW_RATING_INVALID', { min: 1, max: 5 });
  return value;
}

function criteria(role: ReviewerRole, input: Record<string, number> | null | undefined) {
  const allowed = CRITERIA_BY_ROLE[role] as string[];
  const result: CriteriaRatings = {};
  for (const [criterion, value] of Object.entries(input ?? {})) {
    if (!allowed.includes(criterion)) {
      throw new ReviewRuleError('REVIEW_CRITERION_UNKNOWN', { criterion, allowed });
    }
    if (!isStar(value)) throw new ReviewRuleError('REVIEW_CRITERION_INVALID', { criterion });
    result[criterion as ReviewCriterion] = value;
  }
  return result;
}

function assertClean(text: string, blockedTerms: string[]) {
  const reasons = forbiddenContent(text, blockedTerms);
  if (reasons.length) throw new ReviewRuleError('REVIEW_CONTENT_FORBIDDEN', { reasons });
}

/** Brouillon : tout est facultatif, mais rien n'est hors bornes (MFC-10A « brouillons »). */
export function assertDraft(
  role: ReviewerRole,
  input: ReviewInput,
  limits: ContentLimits,
): ReviewDraft {
  const comment = input.comment?.trim() || null;
  if (comment && comment.length > limits.commentMaxLength) {
    throw new ReviewRuleError('REVIEW_COMMENT_TOO_LONG', { max: limits.commentMaxLength });
  }
  return { rating: rating(input.rating), criteria: criteria(role, input.criteria), comment };
}

/** Avis prêt à publier (MFC-10A §8) : note, critères facultatifs, commentaire filtré. */
export function assertSubmittable(
  role: ReviewerRole,
  input: ReviewInput,
  limits: ContentLimits,
): ReviewContent {
  const draft = assertDraft(role, input, limits);
  if (draft.rating === null) throw new ReviewRuleError('REVIEW_RATING_REQUIRED');
  if (!draft.comment) throw new ReviewRuleError('REVIEW_COMMENT_REQUIRED');
  if (draft.comment.length < limits.commentMinLength) {
    throw new ReviewRuleError('REVIEW_COMMENT_TOO_SHORT', { min: limits.commentMinLength });
  }
  assertClean(draft.comment, limits.blockedTerms);
  return { rating: draft.rating, criteria: draft.criteria, comment: draft.comment };
}

/** Réponse publique de la personne notée (MFC-10C §6). */
export function assertResponseText(
  text: string,
  maxLength: number,
  blockedTerms: string[],
): string {
  const trimmed = text.trim();
  if (!trimmed) throw new ReviewRuleError('REVIEW_RESPONSE_REQUIRED');
  if (trimmed.length > maxLength) {
    throw new ReviewRuleError('REVIEW_RESPONSE_TOO_LONG', { max: maxLength });
  }
  assertClean(trimmed, blockedTerms);
  return trimmed;
}

/** Minuscules, sans accents ni ponctuation : « Connârd ! » et « connard » se valent. */
const normalized = (text: string) =>
  ` ${text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;

/** Huit chiffres ou plus, séparés au plus d'une espace, d'un point ou d'un tiret. */
const PHONE = /\+?\d(?:[\s.-]?\d){7,}/;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const LINK =
  /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|fr|bj|ci|sn|tg|ml|bf|ne|gw|io|me|info|biz)\b/i;

/**
 * Contenus refusés avant publication (MFC-10A §6, MFC-10C §6) : injures de la liste configurable,
 * coordonnées (contournement de la plateforme, données personnelles) et liens. Une critique,
 * même sévère, passe (RG-REV-05).
 */
export function forbiddenContent(text: string, blockedTerms: string[]): ForbiddenReason[] {
  const reasons: ForbiddenReason[] = [];
  const words = normalized(text);
  if (blockedTerms.some((term) => words.includes(normalized(term)))) reasons.push('OFFENSIVE');
  if (PHONE.test(text) || EMAIL.test(text)) reasons.push('PERSONAL_DATA');
  if (LINK.test(text)) reasons.push('LINK');
  return reasons;
}
