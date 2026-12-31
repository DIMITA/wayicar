const MIN_WORD_LENGTH = 5;
const MIN_MENTIONS = 2;
const MAX_TERMS = 10;
/** Mots trop généraux pour apprendre quelque chose au propriétaire. */
const IGNORED = new Set(
  'voiture véhicule vehicule location locataire propriétaire proprietaire encore toujours avoir était etait comme aussi depuis pendant après apres avant cette notre votre leurs merci'.split(
    ' ',
  ),
);

export interface RatedComment {
  rating: number | null;
  comment: string | null;
}

/** Mots présents dans plusieurs avis, chacun compté une fois par avis. */
export function recurringTerms(reviews: RatedComment[]) {
  const ratings = new Map<string, number[]>();
  for (const { rating, comment } of reviews) {
    const words = new Set(comment?.toLowerCase().match(/\p{L}+/gu) ?? []);
    for (const word of words) {
      if (word.length < MIN_WORD_LENGTH || IGNORED.has(word) || rating === null) continue;
      ratings.set(word, [...(ratings.get(word) ?? []), rating]);
    }
  }
  return [...ratings]
    .filter(([, values]) => values.length >= MIN_MENTIONS)
    .map(([term, values]) => ({
      term,
      mentions: values.length,
      averageRating:
        Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10,
    }))
    .sort((a, b) => b.mentions - a.mentions || a.term.localeCompare(b.term))
    .slice(0, MAX_TERMS);
}

/** Sur 100 : note (60), demandes acceptées (20), locations non annulées par le propriétaire (20). */
export function trustIndex(input: {
  average: number | null;
  count: number;
  acceptancePercent: number | null;
  ownerCancelPercent: number | null;
}): number | null {
  if (input.average === null || !input.count) return null;
  const rating = ((input.average - 1) / 4) * 60;
  const acceptance = ((input.acceptancePercent ?? 100) / 100) * 20;
  const reliability = ((100 - (input.ownerCancelPercent ?? 0)) / 100) * 20;
  return Math.round(rating + acceptance + reliability);
}
