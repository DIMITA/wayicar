import { BookingStatus as B } from '../../bookings/domain/booking-status';
import { ProviderStatus as P } from './charge-status';
import {
  bookingPayoutWait,
  PayoutBlocker,
  payoutBlockers,
  payoutItems,
  PayoutStatus as S,
  PayoutWait as W,
  reconcilePayout,
  releasePayout,
  submitPayout,
  nextPayoutAttempt,
} from './payout';
import { ruleCode } from './rule-code.spec-helper';

const HOUR = 3_600_000;
const now = new Date('2026-11-10T12:00:00Z');
const context = { now, payoutDelayHours: 24, openRefunds: false, held: false };
const completed = (hoursAgo: number) => ({
  status: B.Completed,
  checkedOutAt: new Date(now.getTime() - hoursAgo * HOUR),
});

describe('bookingPayoutWait : quand le dû d’une réservation devient versable (MFC-06E §6, WF-24)', () => {
  it('location terminée depuis le délai configuré : versable', () => {
    expect(bookingPayoutWait(completed(24), context)).toBeNull();
  });

  it('attend le délai après le check-out (WF-24 : moins de 24 h)', () => {
    expect(bookingPayoutWait(completed(23), context)).toBe(W.Delay);
  });

  it.each([B.PendingOwner, B.PendingPayment, B.Confirmed, B.InProgress])(
    'réservation inachevée (%s) : rien n’est versé',
    (status) => {
      expect(bookingPayoutWait({ status, checkedOutAt: null }, context)).toBe(W.NotFinished);
    },
  );

  it('litige ouvert : montants gelés (RG-PAY-05)', () => {
    expect(bookingPayoutWait({ ...completed(72), status: B.Disputed }, context)).toBe(W.Dispute);
  });

  it.each([B.Cancelled, B.Expired])(
    'réservation %s : la part conservée est versable sans délai',
    (status) => {
      expect(bookingPayoutWait({ status, checkedOutAt: null }, context)).toBeNull();
    },
  );

  it('un remboursement en cours bloque le versement', () => {
    expect(bookingPayoutWait(completed(48), { ...context, openRefunds: true })).toBe(
      W.RefundInProgress,
    );
  });

  it('une retenue imposée par l’administration prime (MFC-06E §9)', () => {
    expect(
      bookingPayoutWait({ ...completed(72), status: B.Disputed }, { ...context, held: true }),
    ).toBe(W.HeldByAdmin);
  });
});

describe('payoutBlockers : conditions du propriétaire (WF-05, WF-24)', () => {
  it('coordonnées Mobile Money et KYC validé : aucun blocage', () => {
    expect(payoutBlockers({ hasAccount: true, kycVerified: true })).toEqual([]);
  });

  it('liste chaque condition manquante', () => {
    expect(payoutBlockers({ hasAccount: false, kycVerified: false })).toEqual([
      PayoutBlocker.AccountMissing,
      PayoutBlocker.KycNotVerified,
    ]);
  });
});

describe('payoutItems : montant net à verser, dettes déduites (MFC-06E §6)', () => {
  it('somme les soldes, ignore les réservations soldées, garde la référence de chacune', () => {
    expect(
      payoutItems(
        [
          { bookingId: 'b1', reference: 'WC-1', balance: 56_250 },
          { bookingId: 'b2', reference: 'WC-2', balance: 0 },
          { bookingId: 'b3', reference: 'WC-3', balance: -6_000 },
        ],
        1,
      ),
    ).toEqual({
      total: 50_250,
      items: [
        { bookingId: 'b1', bookingReference: 'WC-1', amount: 56_250 },
        { bookingId: 'b3', bookingReference: 'WC-3', amount: -6_000 },
      ],
    });
  });

  it('rien à verser si le net est sous le minimum ou négatif', () => {
    const one = (balance: number) => [{ bookingId: 'b1', reference: 'WC-1', balance }];
    expect(payoutItems(one(-10), 1)).toEqual({ total: 0, items: [] });
    expect(payoutItems(one(499), 500)).toEqual({ total: 0, items: [] });
  });
});

describe('cycle du versement (MFC-06E §7)', () => {
  it('retenu → prêt quand les conditions sont réunies', () => {
    expect(releasePayout(S.Held)).toBe(S.Ready);
  });

  it('prêt → en cours une fois soumis, échoué si le prestataire refuse', () => {
    expect(submitPayout(S.Ready, true)).toBe(S.InProgress);
    expect(submitPayout(S.Ready, false)).toBe(S.Failed);
  });

  it.each([S.InProgress, S.Paid, S.Failed])('ne soumet pas un versement %s', (from) => {
    expect(ruleCode(() => submitPayout(from, true))).toBe('PAYOUT_TRANSITION_FORBIDDEN');
  });

  it.each([S.Ready, S.Paid])('ne libère pas un versement %s', (from) => {
    expect(ruleCode(() => releasePayout(from))).toBe('PAYOUT_TRANSITION_FORBIDDEN');
  });

  const observed = (status: P, amount = 50_000) => ({ status, amount, currency: 'XOF' });
  const expected = { amount: 50_000, currency: 'XOF' };

  it.each([
    [S.InProgress, P.Succeeded, S.Paid, 'PAID'],
    [S.InProgress, P.Failed, S.Failed, 'FAILED'],
    [S.InProgress, P.Pending, S.InProgress, 'NONE'],
    [S.Paid, P.Succeeded, S.Paid, 'NONE'],
    [S.Failed, P.Failed, S.Failed, 'NONE'],
    [S.Paid, P.Failed, S.Paid, 'ANOMALY'],
    [S.Failed, P.Succeeded, S.Failed, 'ANOMALY'],
  ])('%s + prestataire %s → %s (%s)', (from, psp, to, effect) => {
    expect(reconcilePayout(from, observed(psp), expected)).toEqual({ status: to, effect });
  });

  it('un montant versé différent est une anomalie', () => {
    expect(reconcilePayout(S.InProgress, observed(P.Succeeded, 1), expected)).toEqual({
      status: S.InProgress,
      effect: 'ANOMALY',
    });
  });
});

describe('nextPayoutAttempt (nouveaux essais automatiques)', () => {
  const at = (minutes: number) => new Date(Date.UTC(2026, 0, 1, 0, minutes));
  const delays = [30, 120];

  it('immédiat sans échec', () => {
    expect(nextPayoutAttempt([], delays)).toEqual({ retry: true, at: null });
  });

  it('espace les essais, compté depuis le dernier échec', () => {
    expect(nextPayoutAttempt([at(0)], delays)).toEqual({ retry: true, at: at(30) });
    expect(nextPayoutAttempt([at(30), at(0)], delays)).toEqual({ retry: true, at: at(150) });
  });

  it('s’arrête quand tous les essais ont échoué', () => {
    expect(nextPayoutAttempt([at(0), at(30), at(150)], delays)).toEqual({ retry: false, at: null });
  });
});
