import { recurringTerms, trustIndex } from './review-insights';

describe('analyse des avis (MFC-12H)', () => {
  it('relève les mots cités dans plusieurs avis, avec leur note moyenne', () => {
    const reviews = [
      { rating: 5, comment: 'Voiture propre, propriétaire ponctuel' },
      { rating: 4, comment: 'Très PROPRE et confortable !' },
      { rating: 2, comment: 'Retard au départ, mais voiture propre.' },
      { rating: 2, comment: 'Encore un retard' },
      { rating: 3, comment: null },
    ];
    expect(recurringTerms(reviews)).toEqual([
      { term: 'propre', mentions: 3, averageRating: 3.7 },
      { term: 'retard', mentions: 2, averageRating: 2 },
    ]);
  });

  it('calcule un indice de confiance expliqué, null sans avis', () => {
    expect(
      trustIndex({ average: null, count: 0, acceptancePercent: 100, ownerCancelPercent: 0 }),
    ).toBeNull();
    expect(
      trustIndex({ average: 5, count: 20, acceptancePercent: 100, ownerCancelPercent: 0 }),
    ).toBe(100);
    // 60 % note, 20 % acceptation, 20 % absence d'annulation.
    expect(
      trustIndex({ average: 3, count: 20, acceptancePercent: 50, ownerCancelPercent: 10 }),
    ).toBe(58);
  });
});
