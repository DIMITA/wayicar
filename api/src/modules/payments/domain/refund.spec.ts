import {
  allocateRefund,
  reconcileRefundPart,
  refundOutcome,
  RefundPartStatus,
  RefundStatus,
  refundable,
} from './refund';
import { ProviderStatus } from './charge-status';
import { ruleCode } from './rule-code.spec-helper';

describe('refundable : solde remboursable d’un encaissement', () => {
  it('retire le déjà remboursé et les remboursements en cours', () => {
    expect(refundable({ amount: 100_000, refundedAmount: 20_000, reservedAmount: 30_000 })).toBe(
      50_000,
    );
  });
});

describe('allocateRefund : un remboursement réparti sur les encaissements (MFC-06D §6)', () => {
  const charges = [
    { id: 'booking', amount: 120_000, refundedAmount: 0, reservedAmount: 0 },
    { id: 'extension', amount: 35_000, refundedAmount: 0, reservedAmount: 0 },
  ];

  it('prend sur le premier encaissement tant qu’il suffit', () => {
    expect(allocateRefund(85_000, charges)).toEqual([{ chargeId: 'booking', amount: 85_000 }]);
  });

  it('déborde sur le suivant (location prolongée puis annulée)', () => {
    expect(allocateRefund(150_000, charges)).toEqual([
      { chargeId: 'booking', amount: 120_000 },
      { chargeId: 'extension', amount: 30_000 },
    ]);
  });

  it('ignore la part déjà remboursée ou réservée', () => {
    const used = [{ ...charges[0], refundedAmount: 100_000, reservedAmount: 20_000 }, charges[1]];
    expect(allocateRefund(10_000, used)).toEqual([{ chargeId: 'extension', amount: 10_000 }]);
  });

  it('refuse de rembourser plus que l’encaissé (double remboursement, montant incohérent)', () => {
    expect(ruleCode(() => allocateRefund(155_001, charges))).toBe('REFUND_EXCEEDS_COLLECTED');
  });

  it('ne crée aucune part pour un montant nul (caution entièrement retenue)', () => {
    expect(allocateRefund(0, charges)).toEqual([]);
  });

  it.each([-1, 1.5, Number.NaN])('refuse un montant %s', (amount) => {
    expect(ruleCode(() => allocateRefund(amount, charges))).toBe('REFUND_AMOUNT_INVALID');
  });
});

describe('refundOutcome : statut d’un remboursement d’après ses parts (MFC-06D §7)', () => {
  const P = RefundPartStatus;
  const part = (status: RefundPartStatus, amount = 50_000) => ({ status, amount });

  it('montant nul sans part : terminé (caution entièrement retenue)', () => {
    expect(refundOutcome(0, [])).toBe(RefundStatus.Refunded);
  });

  it('à traiter tant qu’aucune part n’est soumise', () => {
    expect(refundOutcome(100_000, [part(P.Requested), part(P.Requested)])).toBe(
      RefundStatus.Requested,
    );
  });

  it('en cours dès qu’une part est chez le prestataire ou a abouti', () => {
    expect(refundOutcome(100_000, [part(P.Succeeded), part(P.Requested)])).toBe(
      RefundStatus.InProgress,
    );
    expect(refundOutcome(50_000, [part(P.Submitted)])).toBe(RefundStatus.InProgress);
  });

  it('remboursé quand les parts abouties couvrent le montant', () => {
    expect(refundOutcome(100_000, [part(P.Succeeded), part(P.Succeeded)])).toBe(
      RefundStatus.Refunded,
    );
  });

  it('une part échouée remplacée par une relance aboutie : remboursé', () => {
    expect(refundOutcome(50_000, [part(P.Failed), part(P.Succeeded)])).toBe(RefundStatus.Refunded);
  });

  it('échoué si une part a échoué et qu’aucune n’est en attente', () => {
    expect(refundOutcome(100_000, [part(P.Succeeded), part(P.Failed)])).toBe(RefundStatus.Failed);
  });

  it('reste en cours tant qu’une autre part attend le prestataire', () => {
    expect(refundOutcome(100_000, [part(P.Failed), part(P.Submitted)])).toBe(
      RefundStatus.InProgress,
    );
  });
});

describe('reconcileRefundPart : statut vérifié auprès du prestataire (MFC-06D §11)', () => {
  const P = RefundPartStatus;
  const observed = (status: ProviderStatus, amount = 30_000) => ({
    status,
    amount,
    currency: 'XOF',
  });
  const expected = { amount: 30_000, currency: 'XOF' };

  it.each([
    [P.Submitted, ProviderStatus.Succeeded, P.Succeeded, 'SUCCEEDED'],
    [P.Submitted, ProviderStatus.Failed, P.Failed, 'FAILED'],
    [P.Submitted, ProviderStatus.Pending, P.Submitted, 'NONE'],
    [P.Succeeded, ProviderStatus.Succeeded, P.Succeeded, 'NONE'],
    [P.Failed, ProviderStatus.Failed, P.Failed, 'NONE'],
    [P.Succeeded, ProviderStatus.Failed, P.Succeeded, 'ANOMALY'],
    [P.Failed, ProviderStatus.Succeeded, P.Failed, 'ANOMALY'],
    [P.Requested, ProviderStatus.Succeeded, P.Requested, 'NONE'],
  ])('%s + prestataire %s → %s (%s)', (from, psp, to, effect) => {
    expect(reconcileRefundPart(from, observed(psp), expected)).toEqual({ status: to, effect });
  });

  it('un montant remboursé différent est une anomalie', () => {
    expect(
      reconcileRefundPart(P.Submitted, observed(ProviderStatus.Succeeded, 1), expected),
    ).toEqual({ status: P.Submitted, effect: 'ANOMALY' });
  });
});
