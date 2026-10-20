/**
 * Classement par pertinence (MFC-04A §5) : somme pondérée de signaux compris entre 0 et 1.
 * Formule publique et poids configurables (`search.relevanceWeights`) : pas de classement opaque
 * (02_Modules §4, permissions administrateur). La requête SQL reproduit ces mêmes signaux.
 */
export interface RelevanceWeights {
  proximity: number;
  rating: number;
  instantBooking: number;
  freshness: number;
}

export type RelevanceSignals = RelevanceWeights;

export interface RelevanceFacts {
  distanceKm: number | null;
  radiusKm: number | null;
  ratingAverage: number | null;
  instantBooking: boolean;
  publishedAt: Date | null;
  now: Date;
  newListingDays: number;
}

export const MAX_RATING = 5;
const DAY_MS = 86_400_000;

export function isNewListing(publishedAt: Date | null, now: Date, newListingDays: number) {
  return !!publishedAt && now.getTime() - publishedAt.getTime() <= newListingDays * DAY_MS;
}

export function relevanceSignals(facts: RelevanceFacts): RelevanceSignals {
  const proximity =
    facts.distanceKm === null || !facts.radiusKm
      ? 0
      : Math.max(0, 1 - facts.distanceKm / facts.radiusKm);
  return {
    proximity,
    rating: (facts.ratingAverage ?? 0) / MAX_RATING,
    instantBooking: facts.instantBooking ? 1 : 0,
    freshness: isNewListing(facts.publishedAt, facts.now, facts.newListingDays) ? 1 : 0,
  };
}

export function relevanceScore(signals: RelevanceSignals, weights: RelevanceWeights): number {
  return (Object.keys(weights) as (keyof RelevanceWeights)[]).reduce(
    (score, key) => score + weights[key] * signals[key],
    0,
  );
}

/** Badges attribués automatiquement (MFC-04C §6). « Super Hôte » attend MFC-10. */
export enum ListingBadge {
  New = 'NEW',
  InstantBooking = 'INSTANT_BOOKING',
  Promotion = 'PROMOTION',
}

export function listingBadges(
  listing: { publishedAt: Date | null; instantBooking: boolean; promotionActive: boolean },
  now: Date,
  newListingDays: number,
): ListingBadge[] {
  const badges: ListingBadge[] = [];
  if (isNewListing(listing.publishedAt, now, newListingDays)) badges.push(ListingBadge.New);
  if (listing.instantBooking) badges.push(ListingBadge.InstantBooking);
  if (listing.promotionActive) badges.push(ListingBadge.Promotion);
  return badges;
}

export function roundDistanceKm(meters: number | null): number | null {
  return meters === null ? null : Math.round(meters / 100) / 10;
}
