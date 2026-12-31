import { AlertStatus, isOpenAlert, moveAlert } from './alert-status';

const S = AlertStatus;

describe('Statuts d’une alerte de conformité (MFC-06H §7)', () => {
  it.each([
    [S.UnderWatch, S.InReview],
    [S.InReview, S.ActionRequired],
    [S.ActionRequired, S.InReview],
    [S.InReview, S.Closed],
    [S.InReview, S.AccountSuspended],
    [S.AccountSuspended, S.Closed],
  ])('%s → %s', (from, to) => expect(moveAlert(from, to)).toBe(to));

  it.each([
    [S.Closed, S.InReview],
    [S.InReview, S.InReview],
    [S.AccountSuspended, S.UnderWatch],
  ])('refuse %s → %s', (from, to) => expect(() => moveAlert(from, to)).toThrow());

  it('une alerte close n’est plus ouverte', () => {
    expect(isOpenAlert(S.Closed)).toBe(false);
    expect(isOpenAlert(S.AccountSuspended)).toBe(true);
  });
});
