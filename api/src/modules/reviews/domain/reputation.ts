import { CriteriaRatings, MAX_RATING, MIN_RATING, ReviewCriterion } from './review-content';

export interface RatedReview {
  rating: number;
  criteria: CriteriaRatings;
  publishedAt: Date;
}

export type Distribution = Record<1 | 2 | 3 | 4 | 5, number>;

export interface ReputationSummary {
  count: number;
  /** Moyenne simple, celle qu'on affiche : explicable (MFC-10B §10). */
  average: number | null;
  /** Moyenne pondérée par la récence des avis (MFC-10B §6). */
  weightedScore: number | null;
  distribution: Distribution;
  criteria: Partial<Record<ReviewCriterion, { average: number; count: number }>>;
}

const DAY_MS = 86_400_000;
const round2 = (value: number) => Math.round(value * 100) / 100;
const emptyDistribution = (): Distribution => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });

/** Poids d'un avis : 1 aujourd'hui, ½ après une demi-vie ; 0 jour de demi-vie : pas de pondération. */
const recencyWeight = (publishedAt: Date, now: Date, halfLifeDays: number) =>
  halfLifeDays > 0
    ? 0.5 ** (Math.max(0, now.getTime() - publishedAt.getTime()) / DAY_MS / halfLifeDays)
    : 1;

export function summarize(
  reviews: RatedReview[],
  now: Date,
  halfLifeDays: number,
): ReputationSummary {
  const distribution = emptyDistribution();
  const sums: Partial<Record<ReviewCriterion, { total: number; count: number }>> = {};
  let total = 0;
  let weighted = 0;
  let weights = 0;
  for (const review of reviews) {
    distribution[review.rating as keyof Distribution] += 1;
    total += review.rating;
    const weight = recencyWeight(review.publishedAt, now, halfLifeDays);
    weighted += review.rating * weight;
    weights += weight;
    for (const [criterion, value] of Object.entries(review.criteria)) {
      const sum = (sums[criterion as ReviewCriterion] ??= { total: 0, count: 0 });
      sum.total += value;
      sum.count += 1;
    }
  }
  const criteria: ReputationSummary['criteria'] = {};
  for (const [criterion, sum] of Object.entries(sums)) {
    criteria[criterion as ReviewCriterion] = {
      average: round2(sum.total / sum.count),
      count: sum.count,
    };
  }
  const count = reviews.length;
  return {
    count,
    average: count ? round2(total / count) : null,
    weightedScore: count ? round2(weighted / weights) : null,
    distribution,
    criteria,
  };
}

/** Badges de confiance (02 §10, MFC-10B §7). « Hôte fondateur » dépend de la date de lancement réglée. */
export enum Badge {
  VerifiedHost = 'VERIFIED_HOST',
  FounderHost = 'FOUNDER_HOST',
  SuperHost = 'SUPER_HOST',
  FastResponder = 'FAST_RESPONDER',
  ReliableDriver = 'RELIABLE_DRIVER',
  PremiumVehicle = 'PREMIUM_VEHICLE',
}

/** Badges qui disent la qualité ; « Hôte vérifié » ne dit que l'identité. */
const QUALITY_BADGES = new Set([Badge.SuperHost, Badge.ReliableDriver, Badge.PremiumVehicle]);

export interface RatingThreshold {
  minAverage: number;
  minReviews: number;
}

/** Seuils configurables par l'administration (RG-REV-04), lus dans `reviews.badges`. */
export interface BadgeRules {
  superHost: RatingThreshold & { minRentals: number; maxOwnerCancellations: number };
  reliableDriver: RatingThreshold;
  fastResponder: { maxMedianMinutes: number; minResponses: number };
  premiumVehicle: RatingThreshold;
}

/** Fin de la période des hôtes fondateurs ; null tant que la date de lancement n'est pas réglée. */
export const founderDeadline = (launchDate: string, windowDays: number): Date | null =>
  launchDate ? new Date(Date.parse(launchDate) + (windowDays + 1) * DAY_MS) : null;

const meets = (summary: ReputationSummary, threshold: RatingThreshold) =>
  summary.average !== null &&
  summary.count >= threshold.minReviews &&
  summary.average >= threshold.minAverage;

export interface OwnerFacts {
  summary: ReputationSummary;
  kycVerified: boolean;
  completedRentals: number;
  /** Première location terminée pendant la période de lancement. */
  isFounder: boolean;
  /** Annulations du propriétaire sur les 12 derniers mois. */
  ownerCancellations: number;
  /** Délai médian de réponse aux demandes de réservation. */
  medianResponseMinutes: number | null;
  responses: number;
  suspended: boolean;
}

export function ownerBadges(facts: OwnerFacts, rules: BadgeRules): Badge[] {
  if (facts.suspended) return [];
  const badges: Badge[] = [];
  if (facts.kycVerified && facts.completedRentals > 0) badges.push(Badge.VerifiedHost);
  if (facts.kycVerified && facts.isFounder) badges.push(Badge.FounderHost);
  const superHost = rules.superHost;
  if (
    meets(facts.summary, superHost) &&
    facts.completedRentals >= superHost.minRentals &&
    facts.ownerCancellations <= superHost.maxOwnerCancellations
  ) {
    badges.push(Badge.SuperHost);
  }
  if (
    facts.medianResponseMinutes !== null &&
    facts.responses >= rules.fastResponder.minResponses &&
    facts.medianResponseMinutes <= rules.fastResponder.maxMedianMinutes
  ) {
    badges.push(Badge.FastResponder);
  }
  return badges;
}

export function renterBadges(
  facts: { summary: ReputationSummary; kycVerified: boolean; suspended: boolean },
  rules: BadgeRules,
): Badge[] {
  if (facts.suspended || !facts.kycVerified) return [];
  return meets(facts.summary, rules.reliableDriver) ? [Badge.ReliableDriver] : [];
}

export const vehicleBadges = (summary: ReputationSummary, rules: BadgeRules): Badge[] =>
  meets(summary, rules.premiumVehicle) ? [Badge.PremiumVehicle] : [];

/** MFC-10E §7. */
export enum ReputationStatus {
  Active = 'ACTIVE',
  UnderWatch = 'UNDER_WATCH',
  Degraded = 'DEGRADED',
  Excellence = 'EXCELLENCE',
  Archived = 'ARCHIVED',
}

export function reputationStatus(
  facts: { summary: ReputationSummary; badges: Badge[]; anomalies: number; archived: boolean },
  rules: { degradedBelow: number; degradedMinReviews: number },
): ReputationStatus {
  if (facts.archived) return ReputationStatus.Archived;
  if (facts.anomalies > 0) return ReputationStatus.UnderWatch;
  const { weightedScore, count } = facts.summary;
  if (
    weightedScore !== null &&
    count >= rules.degradedMinReviews &&
    weightedScore < rules.degradedBelow
  ) {
    return ReputationStatus.Degraded;
  }
  if (facts.badges.some((badge) => QUALITY_BADGES.has(badge))) return ReputationStatus.Excellence;
  return ReputationStatus.Active;
}

export const isExtreme = (rating: number) => rating === MIN_RATING || rating === MAX_RATING;
