import {
  applyRefund,
  cancelCharge,
  ChargeStatus,
  isOpenCharge,
  ProviderStatus,
  reconcileCharge,
  submitCharge,
} from './charge-status';
import { ruleCode } from './rule-code.spec-helper';

const S = ChargeStatus;
const P = ProviderStatus;
const expected = { amount: 120_000, currency: 'XOF' };
const observed = (status: ProviderStatus, amount = 120_000, currency = 'XOF') => ({
  status,
  amount,
  currency,
});

describe('submitCharge (INITIATED → PENDING, CLAUDE.md)', () => {
  it('passe en attente une fois la session ouverte chez le prestataire', () => {
    expect(submitCharge(S.Initiated, true)).toBe(S.Pending);
  });

  it("échoue si le prestataire n'a pas pu ouvrir la session", () => {
    expect(submitCharge(S.Initiated, false)).toBe(S.Failed);
  });

  it.each([S.Pending, S.Succeeded, S.Failed])('refuse une seconde soumission depuis %s', (from) => {
    expect(ruleCode(() => submitCharge(from, true))).toBe('PAYMENT_TRANSITION_FORBIDDEN');
  });
});

describe('reconcileCharge : statut vérifié auprès du prestataire (RG-PAY-01, RG-PAY-02)', () => {
  const cases: [ChargeStatus, ProviderStatus, boolean, ChargeStatus, string][] = [
    [S.Pending, P.Succeeded, false, S.Succeeded, 'PAID'],
    [S.Initiated, P.Succeeded, false, S.Succeeded, 'PAID'],
    [S.Pending, P.Failed, false, S.Failed, 'FAILED'],
    [S.Pending, P.Pending, false, S.Pending, 'NONE'],
    [S.Pending, P.Pending, true, S.Timeout, 'TIMED_OUT'],
    [S.Initiated, P.Pending, true, S.Timeout, 'TIMED_OUT'],
    [S.Pending, P.Failed, true, S.Failed, 'FAILED'],
    // Paiement confirmé après expiration : encaissé, la réservation le rembourse (MFC-05B).
    [S.Pending, P.Succeeded, true, S.Succeeded, 'PAID'],
    [S.Timeout, P.Succeeded, true, S.Succeeded, 'PAID'],
    [S.Cancelled, P.Succeeded, false, S.Succeeded, 'PAID'],
    [S.Timeout, P.Pending, true, S.Timeout, 'NONE'],
    [S.Timeout, P.Failed, true, S.Timeout, 'NONE'],
    [S.Cancelled, P.Failed, false, S.Cancelled, 'NONE'],
    // Rejeu : aucun second effet.
    [S.Succeeded, P.Succeeded, false, S.Succeeded, 'NONE'],
    [S.PartiallyRefunded, P.Succeeded, false, S.PartiallyRefunded, 'NONE'],
    [S.Refunded, P.Succeeded, false, S.Refunded, 'NONE'],
    [S.Failed, P.Failed, false, S.Failed, 'NONE'],
    // Le prestataire se contredit : rien ne change, l'anomalie est signalée.
    [S.Failed, P.Succeeded, false, S.Failed, 'ANOMALY'],
    [S.Succeeded, P.Failed, false, S.Succeeded, 'ANOMALY'],
    [S.Succeeded, P.Pending, false, S.Succeeded, 'ANOMALY'],
  ];

  it.each(cases)(
    '%s + prestataire %s (échu : %s) → %s, effet %s',
    (from, psp, expired, to, effect) => {
      expect(reconcileCharge(from, observed(psp), expected, { expired })).toEqual({
        status: to,
        effect,
      });
    },
  );

  it('ne confirme jamais un montant différent de celui demandé (« montant incohérent »)', () => {
    expect(
      reconcileCharge(S.Pending, observed(P.Succeeded, 100), expected, { expired: false }),
    ).toEqual({
      status: S.Pending,
      effect: 'ANOMALY',
    });
  });

  it('ne confirme jamais une autre devise', () => {
    expect(
      reconcileCharge(S.Pending, observed(P.Succeeded, 120_000, 'EUR'), expected, {
        expired: false,
      }),
    ).toEqual({ status: S.Pending, effect: 'ANOMALY' });
  });

  it("ignore un montant différent tant que le paiement n'est pas réussi", () => {
    expect(reconcileCharge(S.Pending, observed(P.Failed, 1), expected, { expired: false })).toEqual(
      {
        status: S.Failed,
        effect: 'FAILED',
      },
    );
  });
});

describe('cancelCharge : demande devenue sans objet (MFC-06A §7 « Annulé », « Expiré »)', () => {
  it.each([S.Initiated, S.Pending])('annule une session %s avant son échéance', (from) => {
    expect(cancelCharge(from, false)).toBe(S.Cancelled);
  });

  it.each([S.Initiated, S.Pending])('une session %s échue passe en TIMEOUT', (from) => {
    expect(cancelCharge(from, true)).toBe(S.Timeout);
  });

  it.each([S.Succeeded, S.Failed, S.Timeout, S.Cancelled, S.Refunded])(
    'ne touche pas un paiement %s',
    (from) => {
      expect(cancelCharge(from, false)).toBe(from);
    },
  );
});

describe('applyRefund : remboursement total ou partiel (MFC-06D §6, WF statut partiellement_remboursé)', () => {
  const charge = { amount: 120_000, refundedAmount: 0, status: S.Succeeded };

  it('rembourse en partie', () => {
    expect(applyRefund(charge, 50_000)).toEqual({
      refundedAmount: 50_000,
      status: S.PartiallyRefunded,
    });
  });

  it('rembourse le solde : REFUNDED', () => {
    expect(
      applyRefund({ ...charge, refundedAmount: 50_000, status: S.PartiallyRefunded }, 70_000),
    ).toEqual({
      refundedAmount: 120_000,
      status: S.Refunded,
    });
  });

  it('refuse un remboursement au-delà du montant encaissé (double remboursement)', () => {
    expect(ruleCode(() => applyRefund({ ...charge, refundedAmount: 100_000 }, 20_001))).toBe(
      'REFUND_EXCEEDS_CHARGE',
    );
  });

  it.each([0, -1, 1.5])('refuse un montant %s', (amount) => {
    expect(ruleCode(() => applyRefund(charge, amount))).toBe('REFUND_AMOUNT_INVALID');
  });

  it.each([S.Pending, S.Failed, S.Timeout, S.Cancelled, S.Refunded])(
    'refuse de rembourser un paiement %s',
    (status) => {
      expect(ruleCode(() => applyRefund({ ...charge, status }, 1))).toBe('REFUND_NOT_ALLOWED');
    },
  );
});

describe('isOpenCharge', () => {
  it('seuls INITIATED et PENDING attendent le prestataire', () => {
    expect(Object.values(S).filter(isOpenCharge)).toEqual([S.Initiated, S.Pending]);
  });
});
