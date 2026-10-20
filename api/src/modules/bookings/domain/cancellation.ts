import { percentOf } from './booking-price';
import { BookingRuleError } from './booking-rule-error';
import { BookingParty } from './booking-status';

/** Politiques de MFC-05D §4. Les paliers de chacune sont des paramètres (D-021). */
export enum CancellationPolicy {
  Flexible = 'FLEXIBLE',
  Moderate = 'MODERATE',
  Strict = 'STRICT',
}

/** Remboursement de `refundPercent` % de la location si l'annulation intervient au moins `minHoursBeforeStart` h avant le départ. */
export interface RefundTier {
  minHoursBeforeStart: number;
  refundPercent: number;
}

const validPercent = (value: number) => Number.isFinite(value) && value >= 0 && value <= 100;

export function validateTiers(tiers: RefundTier[]): RefundTier[] {
  const invalid = tiers.some(
    (tier) => !validPercent(tier.refundPercent) || !(tier.minHoursBeforeStart >= 0),
  );
  if (invalid) throw new BookingRuleError('CANCELLATION_POLICY_INVALID');
  return tiers;
}

export function refundPercentFor(tiers: RefundTier[], hoursBeforeStart: number): number {
  const applicable = [...tiers]
    .sort((a, b) => b.minHoursBeforeStart - a.minHoursBeforeStart)
    .find((tier) => hoursBeforeStart >= tier.minHoursBeforeStart);
  return applicable?.refundPercent ?? 0;
}

export interface CancellationInput {
  by: BookingParty;
  /** Paiement confirmé : sinon rien n'a été encaissé (D-002). */
  paid: boolean;
  amounts: { subtotal: number; serviceFee: number; deposit: number };
  /** Paliers figés à la réservation (MFC-05D §6). */
  tiers: RefundTier[];
  hoursBeforeStart: number;
  refundServiceFeeOnRenterCancellation: boolean;
  ownerPenaltyPercent: number;
  /** Cas de force majeure validé par l'administration (MFC-05D §6). */
  forceMajeure?: boolean;
  /** Dérogation administrative : pourcentage de la location remboursé. */
  adminRefundPercent?: number | null;
}

export interface CancellationOutcome {
  refundPercent: number;
  refund: { rental: number; serviceFee: number; deposit: number; total: number };
  retained: { rental: number; serviceFee: number; total: number };
  ownerPenaltyAmount: number;
}

const NOTHING: CancellationOutcome = {
  refundPercent: 0,
  refund: { rental: 0, serviceFee: 0, deposit: 0, total: 0 },
  retained: { rental: 0, serviceFee: 0, total: 0 },
  ownerPenaltyAmount: 0,
};

/**
 * Remboursement d'une réservation annulée (MFC-05D, WF-21, WF-22). La caution est toujours rendue.
 * Propriétaire ou force majeure : remboursement intégral. Locataire : palier de la politique.
 */
export function cancellationOutcome(input: CancellationInput): CancellationOutcome {
  if (!input.paid) return NOTHING;
  const { subtotal, serviceFee, deposit } = input.amounts;
  const fullRefund = input.by === BookingParty.Owner || input.forceMajeure === true;
  const refundPercent = fullRefund ? 100 : renterSidePercent(input);
  const rental = percentOf(subtotal, refundPercent);
  const feeRefunded =
    fullRefund || (input.refundServiceFeeOnRenterCancellation && refundPercent > 0)
      ? serviceFee
      : 0;
  const ownerPenaltyAmount =
    input.by === BookingParty.Owner && !input.forceMajeure
      ? percentOf(subtotal, input.ownerPenaltyPercent)
      : 0;
  return {
    refundPercent,
    refund: {
      rental,
      serviceFee: feeRefunded,
      deposit,
      total: rental + feeRefunded + deposit,
    },
    retained: {
      rental: subtotal - rental,
      serviceFee: serviceFee - feeRefunded,
      total: subtotal - rental + serviceFee - feeRefunded,
    },
    ownerPenaltyAmount,
  };
}

function renterSidePercent(input: CancellationInput): number {
  const adminPercent = input.by === BookingParty.Admin ? input.adminRefundPercent : null;
  if (adminPercent === null || adminPercent === undefined) {
    return refundPercentFor(validateTiers(input.tiers), input.hoursBeforeStart);
  }
  if (!validPercent(adminPercent)) throw new BookingRuleError('CANCELLATION_POLICY_INVALID');
  return adminPercent;
}
