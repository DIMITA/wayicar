import {
  ListingBadge,
  listingBadges,
  relevanceScore,
  relevanceSignals,
  RelevanceWeights,
  roundDistanceKm,
} from './search-ranking';

const now = new Date('2026-10-20T10:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);
const weights: RelevanceWeights = {
  proximity: 0.5,
  rating: 0.3,
  instantBooking: 0.1,
  freshness: 0.1,
};

const signals = (overrides: Partial<Parameters<typeof relevanceSignals>[0]> = {}) =>
  relevanceSignals({
    distanceKm: null,
    radiusKm: null,
    ratingAverage: null,
    instantBooking: false,
    publishedAt: daysAgo(100),
    now,
    newListingDays: 30,
    ...overrides,
  });

describe('relevanceSignals', () => {
  it('la proximité vaut 1 au centre et 0 au bord du rayon', () => {
    expect(signals({ distanceKm: 0, radiusKm: 10 }).proximity).toBe(1);
    expect(signals({ distanceKm: 5, radiusKm: 10 }).proximity).toBe(0.5);
    expect(signals({ distanceKm: 12, radiusKm: 10 }).proximity).toBe(0);
  });

  it('sans rayon (ville ou zone de carte), la proximité est neutre', () => {
    expect(signals({ distanceKm: 3 }).proximity).toBe(0);
  });

  it('la note est ramenée sur 1 ; une annonce sans avis compte 0', () => {
    expect(signals({ ratingAverage: 4.5 }).rating).toBe(0.9);
    expect(signals().rating).toBe(0);
  });

  it('valorise la réservation instantanée et les annonces récentes', () => {
    expect(signals({ instantBooking: true }).instantBooking).toBe(1);
    expect(signals({ publishedAt: daysAgo(10) }).freshness).toBe(1);
    expect(signals({ publishedAt: daysAgo(31) }).freshness).toBe(0);
  });
});

describe('relevanceScore', () => {
  it('somme pondérée et transparente des signaux', () => {
    const score = relevanceScore(
      { proximity: 1, rating: 0.8, instantBooking: 1, freshness: 0 },
      weights,
    );
    expect(score).toBeCloseTo(0.5 + 0.24 + 0.1);
  });

  it('un véhicule proche et bien noté passe devant un véhicule lointain non noté', () => {
    const near = relevanceScore(
      signals({ distanceKm: 1, radiusKm: 15, ratingAverage: 4.8 }),
      weights,
    );
    const far = relevanceScore(
      signals({ distanceKm: 14, radiusKm: 15, instantBooking: true, publishedAt: daysAgo(1) }),
      weights,
    );
    expect(near).toBeGreaterThan(far);
  });
});

describe('listingBadges', () => {
  it('attribue automatiquement Nouveau, Instantané et Promotion', () => {
    expect(
      listingBadges(
        { publishedAt: daysAgo(3), instantBooking: true, promotionActive: true },
        now,
        30,
      ),
    ).toEqual([ListingBadge.New, ListingBadge.InstantBooking, ListingBadge.Promotion]);
  });

  it('aucun badge pour une annonce ancienne sans option', () => {
    expect(
      listingBadges(
        { publishedAt: daysAgo(90), instantBooking: false, promotionActive: false },
        now,
        30,
      ),
    ).toEqual([]);
  });
});

describe('roundDistanceKm', () => {
  it('arrondit au dixième de kilomètre', () => {
    expect(roundDistanceKm(1_234)).toBe(1.2);
    expect(roundDistanceKm(1_250)).toBe(1.3);
    expect(roundDistanceKm(null)).toBeNull();
  });
});
