import { SearchInput, SearchSort } from './search-criteria';

export enum RecommendationReason {
  SimilarToYours = 'SIMILAR_TO_YOURS',
  PopularNearby = 'POPULAR_NEARBY',
}

/** Véhicule déjà loué (poids fort) ou mis en favori. */
export interface TasteFact {
  weight: number;
  category: string | null;
  dailyPrice: number | null;
}

export interface RecommendationStep {
  reason: RecommendationReason;
  explanation: string;
  input: SearchInput;
}

const PRICE_MARGIN = 1.3;

function favouriteCategory(facts: TasteFact[]): string | null {
  const weights = new Map<string, number>();
  for (const { category, weight } of facts) {
    if (category) weights.set(category, (weights.get(category) ?? 0) + weight);
  }
  return [...weights].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function medianPrice(facts: TasteFact[]): number | null {
  const prices = facts.flatMap(({ dailyPrice }) => (dailyPrice ? [dailyPrice] : []));
  prices.sort((a, b) => a - b);
  return prices.length ? prices[Math.floor((prices.length - 1) / 2)] : null;
}

/**
 * Recherches à lancer l'une après l'autre jusqu'à remplir la liste ; chacune porte son explication.
 * Une recherche exige une ville (MFC-04A) : sans ville connue, c'est la ville principale.
 */
export function planRecommendations(
  facts: TasteFact[],
  knownCity: string | null,
  mainCity: string,
): RecommendationStep[] {
  const city = knownCity ?? mainCity;
  const category = favouriteCategory(facts);
  const price = medianPrice(facts.filter((fact) => fact.category === category));
  const steps: RecommendationStep[] = [];
  if (category) {
    steps.push({
      reason: RecommendationReason.SimilarToYours,
      explanation: 'Proche des véhicules que vous louez ou aimez.',
      input: {
        city,
        categories: [category],
        ...(price && { maxPrice: Math.round(price * PRICE_MARGIN) }),
      },
    });
  }
  steps.push({
    reason: RecommendationReason.PopularNearby,
    explanation: `Parmi les mieux notés à ${city}.`,
    input: { city, sort: SearchSort.Rating },
  });
  return steps;
}
