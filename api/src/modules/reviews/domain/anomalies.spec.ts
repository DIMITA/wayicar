import { ReviewCriterion as C } from './review-content';
import { AnomalyKind, AnomalyRules, reviewAnomalies } from './anomalies';

const rules: AnomalyRules = { burstCount: 3, inconsistencyGap: 3, authorMinReviews: 5 };
const calm = { extremeForSubjectInWindow: 1, authorRatings: [4, 5, 3] };

describe('détection des anomalies de notation (MFC-10B §6)', () => {
  it('un avis ordinaire ne lève rien', () => {
    expect(reviewAnomalies({ rating: 4, criteria: { [C.Communication]: 4 } }, calm, rules)).toEqual(
      [],
    );
  });

  it('note extrême contredite par les critères', () => {
    const review = { rating: 1, criteria: { [C.Communication]: 5, [C.Punctuality]: 4 } };
    expect(reviewAnomalies(review, calm, rules)).toEqual([AnomalyKind.InconsistentCriteria]);
    expect(reviewAnomalies({ rating: 1, criteria: { [C.Communication]: 5 } }, calm, rules)).toEqual(
      [],
    );
  });

  it('rafale de notes extrêmes sur la même personne', () => {
    expect(
      reviewAnomalies(
        { rating: 5, criteria: {} },
        { ...calm, extremeForSubjectInWindow: 3 },
        rules,
      ),
    ).toEqual([AnomalyKind.ExtremeBurst]);
    expect(
      reviewAnomalies(
        { rating: 4, criteria: {} },
        { ...calm, extremeForSubjectInWindow: 9 },
        rules,
      ),
    ).toEqual([]);
  });

  it('auteur qui ne met que des 1', () => {
    const facts = { ...calm, authorRatings: [1, 1, 1, 1, 1] };
    expect(reviewAnomalies({ rating: 1, criteria: {} }, facts, rules)).toEqual([
      AnomalyKind.AuthorAlwaysLowest,
    ]);
    expect(
      reviewAnomalies({ rating: 1, criteria: {} }, { ...calm, authorRatings: [1, 1, 1, 1] }, rules),
    ).toEqual([]);
  });
});
