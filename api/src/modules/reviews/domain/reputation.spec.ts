import { ReviewCriterion as C } from './review-content';
import {
  Badge,
  founderDeadline,
  BadgeRules,
  ownerBadges,
  renterBadges,
  ReputationStatus,
  reputationStatus,
  summarize,
  vehicleBadges,
} from './reputation';

const DAY = 86_400_000;
const now = new Date('2026-10-23T12:00:00Z');
const ago = (days: number) => new Date(now.getTime() - days * DAY);
const review = (rating: number, days = 1, criteria = {}) => ({
  rating,
  criteria,
  publishedAt: ago(days),
});

const rules: BadgeRules = {
  superHost: { minAverage: 4.8, minReviews: 5, minRentals: 5, maxOwnerCancellations: 0 },
  reliableDriver: { minAverage: 4.5, minReviews: 3 },
  fastResponder: { maxMedianMinutes: 120, minResponses: 5 },
  premiumVehicle: { minAverage: 4.8, minReviews: 5 },
};

describe('note moyenne et score (MFC-10B)', () => {
  it('sans avis, pas de note', () => {
    expect(summarize([], now, 180)).toEqual({
      count: 0,
      average: null,
      weightedScore: null,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      criteria: {},
    });
  });

  it('moyenne simple affichée, répartition et moyenne par critère', () => {
    const summary = summarize(
      [
        review(5, 1, { [C.Communication]: 5, [C.Cleanliness]: 4 }),
        review(4, 2, { [C.Communication]: 4 }),
        review(4, 3),
      ],
      now,
      180,
    );
    expect(summary.count).toBe(3);
    expect(summary.average).toBe(4.33);
    expect(summary.distribution).toEqual({ 1: 0, 2: 0, 3: 0, 4: 2, 5: 1 });
    expect(summary.criteria).toEqual({
      [C.Communication]: { average: 4.5, count: 2 },
      [C.Cleanliness]: { average: 4, count: 1 },
    });
  });

  it('les avis récents pèsent plus dans le score (demi-vie)', () => {
    const summary = summarize([review(5, 0), review(1, 180)], now, 180);
    expect(summary.average).toBe(3);
    // poids 1 et 0,5 : (5 + 0,5) / 1,5
    expect(summary.weightedScore).toBe(3.67);
  });

  it('demi-vie nulle : pas de pondération', () => {
    expect(summarize([review(5, 0), review(1, 900)], now, 0).weightedScore).toBe(3);
  });
});

describe('badges (MFC-10B §7, WF-28, RG-REV-04)', () => {
  const excellent = summarize(
    [5, 5, 5, 5, 5].map((r) => review(r)),
    now,
    180,
  );
  const owner = {
    summary: excellent,
    kycVerified: true,
    completedRentals: 6,
    isFounder: false,
    ownerCancellations: 0,
    medianResponseMinutes: 45,
    responses: 6,
    suspended: false,
  };

  it('Hôte vérifié, Super Hôte et Réponse rapide quand les seuils sont atteints', () => {
    expect(ownerBadges(owner, rules)).toEqual([
      Badge.VerifiedHost,
      Badge.SuperHost,
      Badge.FastResponder,
    ]);
  });

  it('Hôte fondateur : première location terminée pendant la période de lancement', () => {
    expect(ownerBadges({ ...owner, isFounder: true }, rules)).toContain(Badge.FounderHost);
    expect(ownerBadges({ ...owner, isFounder: true, kycVerified: false }, rules)).not.toContain(
      Badge.FounderHost,
    );
    expect(founderDeadline('', 30)).toBeNull();
    expect(founderDeadline('2026-12-01', 30)).toEqual(new Date('2027-01-01T00:00:00Z'));
  });

  it('chaque seuil manquant retire son badge', () => {
    expect(ownerBadges({ ...owner, completedRentals: 4 }, rules)).not.toContain(Badge.SuperHost);
    expect(ownerBadges({ ...owner, ownerCancellations: 1 }, rules)).not.toContain(Badge.SuperHost);
    expect(ownerBadges({ ...owner, medianResponseMinutes: 121 }, rules)).not.toContain(
      Badge.FastResponder,
    );
    expect(ownerBadges({ ...owner, responses: 4 }, rules)).not.toContain(Badge.FastResponder);
    expect(ownerBadges({ ...owner, kycVerified: false }, rules)).not.toContain(Badge.VerifiedHost);
    expect(ownerBadges({ ...owner, completedRentals: 0 }, rules)).toEqual([Badge.FastResponder]);
  });

  it('aucun badge pendant une suspension', () => {
    expect(ownerBadges({ ...owner, suspended: true }, rules)).toEqual([]);
    expect(renterBadges({ summary: excellent, kycVerified: true, suspended: true }, rules)).toEqual(
      [],
    );
  });

  it('Conducteur fiable : KYC validé et historique positif', () => {
    const good = summarize(
      [5, 4, 5].map((r) => review(r)),
      now,
      180,
    );
    expect(renterBadges({ summary: good, kycVerified: true, suspended: false }, rules)).toEqual([
      Badge.ReliableDriver,
    ]);
    expect(renterBadges({ summary: good, kycVerified: false, suspended: false }, rules)).toEqual(
      [],
    );
    const few = summarize(
      [5, 5].map((r) => review(r)),
      now,
      180,
    );
    expect(renterBadges({ summary: few, kycVerified: true, suspended: false }, rules)).toEqual([]);
  });

  it('Véhicule premium', () => {
    expect(vehicleBadges(excellent, rules)).toEqual([Badge.PremiumVehicle]);
    expect(
      vehicleBadges(
        summarize(
          [5, 5, 5, 5, 4].map((r) => review(r)),
          now,
          180,
        ),
        rules,
      ),
    ).toEqual([Badge.PremiumVehicle]);
    expect(
      vehicleBadges(
        summarize(
          [5, 5, 5, 4, 4].map((r) => review(r)),
          now,
          180,
        ),
        rules,
      ),
    ).toEqual([]);
  });
});

describe('statut de réputation (MFC-10E §7)', () => {
  const statusRules = { degradedBelow: 3, degradedMinReviews: 3 };
  const of = (ratings: number[]) =>
    summarize(
      ratings.map((r) => review(r)),
      now,
      180,
    );

  it.each<[string, Parameters<typeof reputationStatus>[0], ReputationStatus]>([
    [
      'archivé prime sur tout',
      { summary: of([1, 1, 1]), badges: [], anomalies: 2, archived: true },
      ReputationStatus.Archived,
    ],
    [
      'anomalies : sous surveillance',
      { summary: of([5, 5, 5]), badges: [Badge.SuperHost], anomalies: 1, archived: false },
      ReputationStatus.UnderWatch,
    ],
    [
      'score sous le seuil',
      { summary: of([2, 3, 2]), badges: [], anomalies: 0, archived: false },
      ReputationStatus.Degraded,
    ],
    [
      'trop peu d’avis pour dégrader',
      { summary: of([1, 1]), badges: [], anomalies: 0, archived: false },
      ReputationStatus.Active,
    ],
    [
      'badge de qualité',
      { summary: of([5]), badges: [Badge.ReliableDriver], anomalies: 0, archived: false },
      ReputationStatus.Excellence,
    ],
    [
      'Hôte vérifié seul n’est pas l’excellence',
      { summary: of([4]), badges: [Badge.VerifiedHost], anomalies: 0, archived: false },
      ReputationStatus.Active,
    ],
  ])('%s', (_, facts, expected) => {
    expect(reputationStatus(facts, statusRules)).toBe(expected);
  });
});
