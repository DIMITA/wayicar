import { ReviewStatus as S } from './review-lifecycle';
import {
  assertCanContest,
  assertCanDecide,
  CaseAction as A,
  CaseStatus as CS,
  caseTransition,
  isClosable,
  ModerationDecision as D,
  moderate,
  nextSanction,
  SanctionType,
} from './moderation';
import { ruleCode } from './rule-code.spec-helper';

const DAY = 86_400_000;
const decidedAt = new Date('2026-10-20T10:00:00Z');
const at = (days: number) => new Date(decidedAt.getTime() + days * DAY);

describe('décisions de modération (MFC-10C §7, §9)', () => {
  it.each<[S, D, 'SUPPORT' | 'ADMIN', S]>([
    [S.Flagged, D.Keep, 'SUPPORT', S.Published],
    [S.Flagged, D.Hide, 'SUPPORT', S.Hidden],
    [S.Published, D.Hide, 'SUPPORT', S.Hidden],
    [S.Hidden, D.Delete, 'ADMIN', S.Deleted],
    [S.Flagged, D.Delete, 'ADMIN', S.Deleted],
    [S.Hidden, D.Restore, 'ADMIN', S.Published],
    [S.Deleted, D.Restore, 'ADMIN', S.Published],
  ])('%s + %s par %s → %s', (from, decision, role, to) => {
    expect(moderate(from, decision, role)).toBe(to);
  });

  it('le support masque mais ne supprime ni ne restaure', () => {
    expect(ruleCode(() => moderate(S.Hidden, D.Delete, 'SUPPORT'))).toBe('MODERATION_FORBIDDEN');
    expect(ruleCode(() => moderate(S.Hidden, D.Restore, 'SUPPORT'))).toBe('MODERATION_FORBIDDEN');
  });

  it('refuse une décision sans objet', () => {
    expect(ruleCode(() => moderate(S.Published, D.Restore, 'ADMIN'))).toBe(
      'MODERATION_TRANSITION_INVALID',
    );
    expect(ruleCode(() => moderate(S.Pending, D.Hide, 'ADMIN'))).toBe(
      'MODERATION_TRANSITION_INVALID',
    );
    expect(ruleCode(() => moderate(S.Deleted, D.Hide, 'ADMIN'))).toBe(
      'MODERATION_TRANSITION_INVALID',
    );
  });
});

describe('dossier de signalement (MFC-10D §5, §7)', () => {
  it.each<[CS, A, CS]>([
    [CS.Open, A.Assign, CS.InReview],
    [CS.Open, A.RequestInfo, CS.InfoRequired],
    [CS.InReview, A.RequestInfo, CS.InfoRequired],
    [CS.InfoRequired, A.ProvideInfo, CS.InReview],
    [CS.Open, A.Decide, CS.Resolved],
    [CS.InfoRequired, A.Decide, CS.Resolved],
    [CS.Resolved, A.Contest, CS.Contested],
    [CS.Contested, A.Decide, CS.Closed],
    [CS.Resolved, A.Close, CS.Closed],
  ])('%s + %s → %s', (from, action, to) => {
    expect(caseTransition(from, action)).toBe(to);
  });

  it('un dossier clos ne bouge plus', () => {
    for (const action of Object.values(A)) {
      expect(ruleCode(() => caseTransition(CS.Closed, action))).toBe('CASE_TRANSITION_INVALID');
    }
  });

  it('le recours est tranché par un administrateur autre que le premier décideur', () => {
    const contested = { status: CS.Contested, decidedBy: 'support-1' };
    expect(ruleCode(() => assertCanDecide(contested, { id: 'support-2', role: 'SUPPORT' }))).toBe(
      'CASE_APPEAL_ADMIN_ONLY',
    );
    expect(
      ruleCode(() =>
        assertCanDecide({ ...contested, decidedBy: 'admin-1' }, { id: 'admin-1', role: 'ADMIN' }),
      ),
    ).toBe('CASE_APPEAL_SAME_MODERATOR');
    expect(ruleCode(() => assertCanDecide(contested, { id: 'admin-1', role: 'ADMIN' }))).toBeNull();
    expect(
      ruleCode(() =>
        assertCanDecide({ status: CS.Open, decidedBy: null }, { id: 's', role: 'SUPPORT' }),
      ),
    ).toBeNull();
  });

  it('contestation limitée en nombre et en durée (MFC-10D §6)', () => {
    const rules = { appealWindowDays: 7, maxAppeals: 1 };
    const resolved = { status: CS.Resolved, decidedAt, appeals: 0 };
    expect(ruleCode(() => assertCanContest(resolved, at(6), rules))).toBeNull();
    expect(ruleCode(() => assertCanContest(resolved, at(7), rules))).toBe('CASE_APPEAL_CLOSED');
    expect(ruleCode(() => assertCanContest({ ...resolved, appeals: 1 }, at(1), rules))).toBe(
      'CASE_APPEAL_LIMIT',
    );
    expect(ruleCode(() => assertCanContest({ ...resolved, status: CS.Open }, at(1), rules))).toBe(
      'CASE_NOT_CONTESTABLE',
    );
  });

  it('un dossier résolu se clôt à la fin du délai de recours', () => {
    const resolved = { status: CS.Resolved, decidedAt };
    expect(isClosable(resolved, at(6), 7)).toBe(false);
    expect(isClosable(resolved, at(7), 7)).toBe(true);
    expect(isClosable({ ...resolved, status: CS.Contested }, at(30), 7)).toBe(false);
  });
});

describe('sanctions progressives (MFC-10D §3)', () => {
  it('avertissement, puis interdiction de publier, puis revue du compte', () => {
    expect(nextSanction(0)).toBe(SanctionType.Warning);
    expect(nextSanction(1)).toBe(SanctionType.ReviewBan);
    expect(nextSanction(2)).toBe(SanctionType.AccountReview);
    expect(nextSanction(7)).toBe(SanctionType.AccountReview);
  });
});
