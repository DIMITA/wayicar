import { planRecommendations, RecommendationReason, TasteFact } from './recommendation';

const fact = (weight: number, category: string, dailyPrice: number): TasteFact => ({
  weight,
  category,
  dailyPrice,
});

describe('recommandations au locataire (MFC-15)', () => {
  it('cherche d’abord la catégorie la plus louée, autour du prix habituel', () => {
    const [first] = planRecommendations(
      [fact(3, 'SUV', 40_000), fact(1, 'SEDAN', 20_000), fact(3, 'SUV', 50_000)],
      'Cotonou',
      'Parakou',
    );
    expect(first).toEqual({
      reason: RecommendationReason.SimilarToYours,
      explanation: 'Proche des véhicules que vous louez ou aimez.',
      input: { city: 'Cotonou', categories: ['SUV'], maxPrice: 52_000 },
    });
  });

  it('sans historique ni ville connue, propose les mieux notés de la ville principale', () => {
    expect(planRecommendations([], null, 'Cotonou')).toEqual([
      {
        reason: RecommendationReason.PopularNearby,
        explanation: 'Parmi les mieux notés à Cotonou.',
        input: { city: 'Cotonou', sort: 'RATING' },
      },
    ]);
  });
});
