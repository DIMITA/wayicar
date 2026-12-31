import { DisputeRuleError } from './dispute-rule-error';
import { answerClaim, InsurerClaimStatus as S } from './insurer-claim';

describe('Sinistre transmis à l’assureur (MFC-11D §4)', () => {
  it.each([
    [S.Sent, S.Accepted, null],
    [S.Sent, S.Refused, null],
    [S.Accepted, S.Settled, 150_000],
    [S.Accepted, S.Refused, null],
  ])('%s → %s', (from, to, amount) => {
    expect(() => answerClaim(from, to, amount)).not.toThrow();
  });

  it.each([
    [S.Sent, S.Settled, 150_000],
    [S.Refused, S.Accepted, null],
    [S.Settled, S.Refused, null],
    [S.Accepted, S.Settled, null],
    [S.Sent, S.Accepted, 150_000],
  ])('%s → %s avec %p est refusé', (from, to, amount) => {
    expect(() => answerClaim(from, to, amount)).toThrow(DisputeRuleError);
  });
});
