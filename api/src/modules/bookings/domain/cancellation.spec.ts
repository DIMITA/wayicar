import { BookingParty } from './booking-status';
import {
  CancellationInput,
  cancellationOutcome,
  refundPercentFor,
  RefundTier,
  validateTiers,
} from './cancellation';
import { ruleCode } from './rule-code.spec-helper';

const MODERATE: RefundTier[] = [
  { minHoursBeforeStart: 120, refundPercent: 100 },
  { minHoursBeforeStart: 24, refundPercent: 50 },
];

describe('refundPercentFor (MFC-05D §4, WF-21 « politique variable selon délai avant départ »)', () => {
  it.each([
    [200, 100],
    [120, 100],
    [119.9, 50],
    [24, 50],
    [23, 0],
    [-5, 0],
  ])('%s h avant le départ → %s %%', (hours, percent) => {
    expect(refundPercentFor(MODERATE, hours)).toBe(percent);
  });

  it('ne dépend pas de l’ordre des paliers', () => {
    expect(refundPercentFor([...MODERATE].reverse(), 30)).toBe(50);
  });
});

describe('validateTiers', () => {
  it('refuse un pourcentage hors de 0 à 100', () => {
    expect(ruleCode(() => validateTiers([{ minHoursBeforeStart: 0, refundPercent: 120 }]))).toBe(
      'CANCELLATION_POLICY_INVALID',
    );
  });

  it('refuse un délai négatif', () => {
    expect(ruleCode(() => validateTiers([{ minHoursBeforeStart: -1, refundPercent: 10 }]))).toBe(
      'CANCELLATION_POLICY_INVALID',
    );
  });
});

describe('cancellationOutcome (MFC-05D §6, WF-21, WF-22)', () => {
  const base: CancellationInput = {
    by: BookingParty.Renter,
    paid: true,
    amounts: { subtotal: 100_000, serviceFee: 5_000, deposit: 50_000 },
    tiers: MODERATE,
    hoursBeforeStart: 48,
    refundServiceFeeOnRenterCancellation: false,
    ownerPenaltyPercent: 0,
  };

  it('rien à rembourser avant paiement (D-002)', () => {
    const outcome = cancellationOutcome({ ...base, paid: false });
    expect(outcome.refund.total).toBe(0);
    expect(outcome.retained.total).toBe(0);
  });

  it('locataire : applique le palier, garde les frais, rend toute la caution', () => {
    expect(cancellationOutcome(base)).toEqual({
      refundPercent: 50,
      refund: { rental: 50_000, serviceFee: 0, deposit: 50_000, total: 100_000 },
      retained: { rental: 50_000, serviceFee: 5_000, total: 55_000 },
      ownerPenaltyAmount: 0,
    });
  });

  it('locataire : rend les frais si la plateforme le prévoit', () => {
    const outcome = cancellationOutcome({ ...base, refundServiceFeeOnRenterCancellation: true });
    expect(outcome.refund.serviceFee).toBe(5_000);
  });

  it('locataire trop tard : seule la caution est rendue', () => {
    const outcome = cancellationOutcome({ ...base, hoursBeforeStart: 2 });
    expect(outcome.refund).toEqual({ rental: 0, serviceFee: 0, deposit: 50_000, total: 50_000 });
  });

  it('propriétaire : remboursement intégral et pénalité configurée', () => {
    const outcome = cancellationOutcome({
      ...base,
      by: BookingParty.Owner,
      hoursBeforeStart: 2,
      ownerPenaltyPercent: 10,
    });
    expect(outcome.refundPercent).toBe(100);
    expect(outcome.refund.total).toBe(155_000);
    expect(outcome.retained.total).toBe(0);
    expect(outcome.ownerPenaltyAmount).toBe(10_000);
  });

  it('force majeure : remboursement intégral sans pénalité', () => {
    const outcome = cancellationOutcome({
      ...base,
      by: BookingParty.Admin,
      forceMajeure: true,
      hoursBeforeStart: 1,
      ownerPenaltyPercent: 10,
    });
    expect(outcome.refund.total).toBe(155_000);
    expect(outcome.ownerPenaltyAmount).toBe(0);
  });

  it('dérogation administrative : pourcentage choisi sur la location', () => {
    const outcome = cancellationOutcome({
      ...base,
      by: BookingParty.Admin,
      adminRefundPercent: 80,
      hoursBeforeStart: 1,
    });
    expect(outcome.refund).toEqual({
      rental: 80_000,
      serviceFee: 0,
      deposit: 50_000,
      total: 130_000,
    });
  });

  it('administration sans dérogation : politique du locataire', () => {
    const outcome = cancellationOutcome({ ...base, by: BookingParty.Admin });
    expect(outcome.refundPercent).toBe(50);
  });

  it('refuse un pourcentage de dérogation invalide', () => {
    expect(
      ruleCode(() =>
        cancellationOutcome({ ...base, by: BookingParty.Admin, adminRefundPercent: 150 }),
      ),
    ).toBe('CANCELLATION_POLICY_INVALID');
  });
});
