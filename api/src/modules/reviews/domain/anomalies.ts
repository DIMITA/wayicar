import { CriteriaRatings, MIN_RATING } from './review-content';
import { isExtreme } from './reputation';

/** Signaux de manipulation (MFC-10B §6) ; l'avis reste publié, un modérateur tranche. */
export enum AnomalyKind {
  InconsistentCriteria = 'INCONSISTENT_CRITERIA',
  ExtremeBurst = 'EXTREME_BURST',
  AuthorAlwaysLowest = 'AUTHOR_ALWAYS_LOWEST',
  /** Contenu relevé par le contrôle automatique (D-107). */
  SuspectContent = 'SUSPECT_CONTENT',
}

export interface AnomalyRules {
  /** Notes extrêmes reçues par une même personne dans `reviews.anomalyWindowHours`. */
  burstCount: number;
  /** Écart entre la note et la moyenne des critères (2 critères au moins). */
  inconsistencyGap: number;
  /** Avis publiés par l'auteur avant de juger son habitude. */
  authorMinReviews: number;
}

export interface AnomalyFacts {
  /** Notes extrêmes reçues par la personne notée dans la fenêtre, celle-ci comprise. */
  extremeForSubjectInWindow: number;
  /** Notes de tous les avis de l'auteur, celle-ci comprise. */
  authorRatings: number[];
}

export function reviewAnomalies(
  review: { rating: number; criteria: CriteriaRatings },
  facts: AnomalyFacts,
  rules: AnomalyRules,
): AnomalyKind[] {
  const anomalies: AnomalyKind[] = [];
  const values = Object.values(review.criteria);
  if (isExtreme(review.rating) && values.length >= 2) {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    if (Math.abs(review.rating - mean) >= rules.inconsistencyGap) {
      anomalies.push(AnomalyKind.InconsistentCriteria);
    }
  }
  if (isExtreme(review.rating) && facts.extremeForSubjectInWindow >= rules.burstCount) {
    anomalies.push(AnomalyKind.ExtremeBurst);
  }
  if (
    facts.authorRatings.length >= rules.authorMinReviews &&
    facts.authorRatings.every((rating) => rating === MIN_RATING)
  ) {
    anomalies.push(AnomalyKind.AuthorAlwaysLowest);
  }
  return anomalies;
}
