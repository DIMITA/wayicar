import {
  DisputeAction as A,
  DisputeStatus as S,
  isActive,
  nextDisputeStatus,
  slaRunning,
} from './dispute-status';
import { ruleCode } from './rule-code.spec-helper';

describe('machine d’état du dossier (MFC-11A §7, MFC-11C §7, MFC-11D §7)', () => {
  it.each([
    [S.Open, A.Assign, S.Investigating],
    [S.Open, A.Reject, S.Rejected],
    [S.ToQualify, A.Qualify, S.Open],
    [S.ToQualify, A.Reject, S.Rejected],
    [S.Investigating, A.RequestInfo, S.AwaitingInfo],
    [S.AwaitingInfo, A.InfoReceived, S.Investigating],
    [S.Investigating, A.StartMediation, S.Mediation],
    [S.Mediation, A.RequestInfo, S.AwaitingInfo],
    [S.Mediation, A.Suspend, S.Suspended],
    [S.Investigating, A.Recommend, S.Recommended],
    [S.Mediation, A.Recommend, S.Recommended],
    [S.Recommended, A.SendBack, S.Investigating],
    [S.Recommended, A.Validate, S.DecisionValidated],
    [S.DecisionValidated, A.Appeal, S.Appealed],
    [S.Rejected, A.Appeal, S.Appealed],
    [S.DecisionValidated, A.CancelDecision, S.Investigating],
    [S.DecisionValidated, A.LapseAgreement, S.Mediation],
    [S.DecisionValidated, A.Execute, S.PaymentInProgress],
    [S.Rejected, A.Execute, S.PaymentInProgress],
    [S.PaymentInProgress, A.Close, S.Closed],
  ])('%s + %s → %s', (from, action, to) => {
    expect(nextDisputeStatus(from, action)).toBe(to);
  });

  it('la requalification et la réaffectation gardent le statut en cours', () => {
    expect(nextDisputeStatus(S.Open, A.Qualify)).toBe(S.Open);
    expect(nextDisputeStatus(S.Mediation, A.Qualify)).toBe(S.Mediation);
    expect(nextDisputeStatus(S.AwaitingInfo, A.Assign)).toBe(S.AwaitingInfo);
    expect(nextDisputeStatus(S.Appealed, A.Assign)).toBe(S.Appealed);
  });

  it('la reprise et l’issue d’un recours sont décidées par le service', () => {
    expect(nextDisputeStatus(S.Suspended, A.Resume)).toBeNull();
    expect(nextDisputeStatus(S.Appealed, A.DecideAppeal)).toBeNull();
  });

  it.each([
    [S.ToQualify, A.Assign],
    [S.Open, A.Recommend],
    [S.Recommended, A.Execute],
    [S.Closed, A.Appeal],
    [S.Appealed, A.Appeal],
    [S.PaymentInProgress, A.CancelDecision],
    [S.Rejected, A.Validate],
  ])('refuse %s + %s', (from, action) => {
    expect(ruleCode(() => nextDisputeStatus(from, action))).toBe('DISPUTE_TRANSITION_INVALID');
  });

  it('seul un dossier clôturé est inactif', () => {
    expect(Object.values(S).filter((status) => !isActive(status))).toEqual([S.Closed]);
  });

  it('le SLA court de la qualification à la décision, pas pendant une suspension', () => {
    expect(
      [S.Open, S.Investigating, S.AwaitingInfo, S.Mediation, S.Recommended, S.Appealed].every(
        slaRunning,
      ),
    ).toBe(true);
    expect(
      [S.ToQualify, S.Suspended, S.DecisionValidated, S.Rejected, S.Closed].some(slaRunning),
    ).toBe(false);
  });
});
