import {
  assertAppeal,
  assertAppealReviewer,
  assertFourEyes,
  assertReason,
  DecisionType as D,
  executionDue,
  settle,
} from './dispute-decision';
import { DisputeStatus as S } from './dispute-status';
import { ruleCode } from './rule-code.spec-helper';

const HOUR = 3_600_000;
const decided = new Date('2026-10-23T10:00:00Z');
const at = (hours: number) => new Date(decided.getTime() + hours * HOUR);

const input = {
  type: D.PartialRetention,
  ownerCompensation: 30_000,
  renterRefund: 0,
  depositAmount: 100_000,
  refundableAmount: 70_000,
  maxAmount: 5_000_000,
};
const code = (overrides: Partial<typeof input>) =>
  ruleCode(() => settle({ ...input, ...overrides }));

describe('impacts financiers de la décision (MFC-11D §3, D-055)', () => {
  it('une retenue partielle prend sur la caution et rend le reste', () => {
    expect(settle(input)).toEqual({
      ownerCompensation: 30_000,
      retainedDepositAmount: 30_000,
      outstandingAmount: 0,
      renterRefundAmount: 0,
    });
  });

  it('au-delà de la caution, la retenue est plafonnée et le reste dû enregistré', () => {
    expect(settle({ ...input, type: D.Compensation, ownerCompensation: 180_000 })).toEqual({
      ownerCompensation: 180_000,
      retainedDepositAmount: 100_000,
      outstandingAmount: 80_000,
      renterRefundAmount: 0,
    });
    expect(
      settle({ ...input, type: D.Compensation, depositAmount: 0, ownerCompensation: 20_000 }),
    ).toMatchObject({
      retainedDepositAmount: 0,
      outstandingAmount: 20_000,
    });
  });

  it('un remboursement rend une partie de la location au locataire', () => {
    expect(
      settle({ ...input, type: D.Refund, ownerCompensation: 0, renterRefund: 25_000 }),
    ).toEqual({
      ownerCompensation: 0,
      retainedDepositAmount: 0,
      outstandingAmount: 0,
      renterRefundAmount: 25_000,
    });
  });

  it('chaque type de décision impose des montants cohérents', () => {
    expect(code({ type: D.PartialRetention, ownerCompensation: 100_000 })).toBe(
      'DISPUTE_DECISION_INCONSISTENT',
    );
    expect(code({ type: D.PartialRetention, ownerCompensation: 0 })).toBe(
      'DISPUTE_DECISION_INCONSISTENT',
    );
    expect(code({ type: D.FullRetention, ownerCompensation: 100_000 })).toBeNull();
    expect(code({ type: D.FullRetention, ownerCompensation: 50_000 })).toBe(
      'DISPUTE_DECISION_INCONSISTENT',
    );
    expect(code({ type: D.FullRetention, depositAmount: 0, ownerCompensation: 0 })).toBe(
      'DISPUTE_DECISION_INCONSISTENT',
    );
    expect(code({ type: D.Refund, ownerCompensation: 0, renterRefund: 0 })).toBe(
      'DISPUTE_DECISION_INCONSISTENT',
    );
    expect(code({ type: D.Compensation, ownerCompensation: 0 })).toBe(
      'DISPUTE_DECISION_INCONSISTENT',
    );
    expect(code({ type: D.Amicable, ownerCompensation: 0, renterRefund: 0 })).toBeNull();
    expect(code({ type: D.Rejected, ownerCompensation: 0 })).toBeNull();
  });

  it('refuse un montant incohérent (MFC-11D §8)', () => {
    expect(code({ ownerCompensation: -1 })).toBe('DISPUTE_AMOUNT_INVALID');
    expect(code({ ownerCompensation: 10.5 })).toBe('DISPUTE_AMOUNT_INVALID');
    expect(code({ type: D.Compensation, ownerCompensation: 5_000_001 })).toBe(
      'DISPUTE_AMOUNT_TOO_HIGH',
    );
    expect(code({ type: D.Refund, ownerCompensation: 0, renterRefund: 70_001 })).toBe(
      'DISPUTE_REFUND_TOO_HIGH',
    );
  });

  it('une décision est motivée', () => {
    expect(ruleCode(() => assertReason('Ok', 10))).toBe('DISPUTE_REASON_REQUIRED');
    expect(ruleCode(() => assertReason('Devis du carrossier joint au dossier.', 10))).toBeNull();
  });
});

describe('validation par l’autorité compétente (MFC-11D §5)', () => {
  it('au-delà du seuil, la recommandation est validée par une autre personne', () => {
    const base = { threshold: 200_000, recommenderId: 's1' };
    expect(
      ruleCode(() => assertFourEyes({ ...base, amount: 150_000, validatorId: 's1' })),
    ).toBeNull();
    expect(ruleCode(() => assertFourEyes({ ...base, amount: 200_000, validatorId: 's1' }))).toBe(
      'DISPUTE_FOUR_EYES',
    );
    expect(
      ruleCode(() => assertFourEyes({ ...base, amount: 200_000, validatorId: 's2' })),
    ).toBeNull();
  });

  it('un recours est examiné par une autre personne que l’auteur de la décision', () => {
    expect(ruleCode(() => assertAppealReviewer('a1', 'a1'))).toBe('DISPUTE_APPEAL_SAME_REVIEWER');
    expect(ruleCode(() => assertAppealReviewer('a1', 'a2'))).toBeNull();
  });
});

describe('recours (MFC-11D §6 « immuables, hors procédure de recours »)', () => {
  const appeal = {
    status: S.DecisionValidated,
    final: false,
    deadline: at(72),
    now: at(10),
    appeals: 0,
    maxAppeals: 1,
    acceptedByActor: false,
  };
  const appealCode = (overrides: Partial<typeof appeal>) =>
    ruleCode(() => assertAppeal({ ...appeal, ...overrides }));

  it('une partie conteste la décision dans le délai', () => {
    expect(appealCode({})).toBeNull();
    expect(appealCode({ status: S.Rejected })).toBeNull();
  });

  it('refuse un recours hors délai, en double, après acceptation ou sur une décision définitive', () => {
    expect(appealCode({ now: at(72) })).toBe('DISPUTE_APPEAL_CLOSED');
    expect(appealCode({ appeals: 1 })).toBe('DISPUTE_APPEAL_LIMIT');
    expect(appealCode({ acceptedByActor: true })).toBe('DISPUTE_DECISION_ACCEPTED');
    expect(appealCode({ final: true })).toBe('DISPUTE_NOT_APPEALABLE');
    expect(appealCode({ status: S.Mediation })).toBe('DISPUTE_NOT_APPEALABLE');
  });
});

describe('exécution de la décision (MFC-11D §6 « uniquement après validation »)', () => {
  const due = {
    type: D.PartialRetention,
    final: false,
    renterAccepted: false,
    ownerAccepted: false,
    deadline: at(72),
    now: at(10),
  };
  const when = (overrides: Partial<typeof due>) => executionDue({ ...due, ...overrides });

  it('attend la fin du délai de recours, sauf si les deux parties acceptent', () => {
    expect(when({})).toBe('WAIT');
    expect(when({ renterAccepted: true })).toBe('WAIT');
    expect(when({ renterAccepted: true, ownerAccepted: true })).toBe('EXECUTE');
    expect(when({ now: at(72) })).toBe('EXECUTE');
  });

  it('une décision sur recours s’exécute aussitôt', () => {
    expect(when({ final: true })).toBe('EXECUTE');
  });

  it('un accord amiable exige l’accord des deux parties ; à défaut il retourne en médiation', () => {
    expect(when({ type: D.Amicable, now: at(72), renterAccepted: true })).toBe('LAPSE');
    expect(when({ type: D.Amicable, renterAccepted: true, ownerAccepted: true })).toBe('EXECUTE');
    expect(when({ type: D.Amicable })).toBe('WAIT');
  });
});
