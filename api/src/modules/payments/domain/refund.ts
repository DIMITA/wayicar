import { ObservedTransaction, ProviderStatus } from './charge-status';
import { PaymentRuleError } from './payment-rule-error';

/** Remboursement ou mouvement de caution demandé par la réservation (MFC-06D §7). */
export enum RefundStatus {
  /** À traiter : enregistré, pas encore soumis au prestataire. */
  Requested = 'REQUESTED',
  InProgress = 'IN_PROGRESS',
  Refunded = 'REFUNDED',
  Failed = 'FAILED',
}

/** Part d'un remboursement imputée sur un encaissement précis. */
export enum RefundPartStatus {
  Requested = 'REQUESTED',
  Submitted = 'SUBMITTED',
  Succeeded = 'SUCCEEDED',
  Failed = 'FAILED',
}

export interface ChargeBalance {
  id: string;
  amount: number;
  refundedAmount: number;
  /** Parts de remboursement soumises ou à soumettre, pas encore abouties. */
  reservedAmount: number;
}

export interface RefundAllocation {
  chargeId: string;
  amount: number;
}

export const refundable = (charge: Omit<ChargeBalance, 'id'>) =>
  charge.amount - charge.refundedAmount - charge.reservedAmount;

/** Répartit le montant sur les encaissements dans l'ordre fourni (le plus ancien d'abord). */
export function allocateRefund(amount: number, charges: ChargeBalance[]): RefundAllocation[] {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new PaymentRuleError('REFUND_AMOUNT_INVALID', { amount });
  }
  const available = charges.reduce((sum, charge) => sum + Math.max(0, refundable(charge)), 0);
  if (amount > available) {
    throw new PaymentRuleError('REFUND_EXCEEDS_COLLECTED', { amount, available });
  }
  const allocations: RefundAllocation[] = [];
  let remaining = amount;
  for (const charge of charges) {
    if (remaining === 0) break;
    const part = Math.min(remaining, Math.max(0, refundable(charge)));
    if (part > 0) allocations.push({ chargeId: charge.id, amount: part });
    remaining -= part;
  }
  return allocations;
}

/**
 * Remboursé quand les parts abouties couvrent le montant : une part échouée puis relancée ne
 * compte plus. En échec quand il reste un solde et que plus rien n'est en attente.
 */
export function refundOutcome(
  amount: number,
  parts: { status: RefundPartStatus; amount: number }[],
): RefundStatus {
  const P = RefundPartStatus;
  const succeeded = parts
    .filter((part) => part.status === P.Succeeded)
    .reduce((sum, part) => sum + part.amount, 0);
  if (succeeded >= amount) return RefundStatus.Refunded;
  const has = (status: RefundPartStatus) => parts.some((part) => part.status === status);
  if (has(P.Submitted)) return RefundStatus.InProgress;
  if (has(P.Requested)) {
    return has(P.Succeeded) || has(P.Failed) ? RefundStatus.InProgress : RefundStatus.Requested;
  }
  return RefundStatus.Failed;
}

export type RefundPartEffect = 'NONE' | 'SUCCEEDED' | 'FAILED' | 'ANOMALY';

export function reconcileRefundPart(
  current: RefundPartStatus,
  observed: ObservedTransaction,
  expected: { amount: number; currency: string },
): { status: RefundPartStatus; effect: RefundPartEffect } {
  const succeeded = observed.status === ProviderStatus.Succeeded;
  const keep = (effect: RefundPartEffect) => ({ status: current, effect });
  if (current === RefundPartStatus.Submitted) {
    if (succeeded) {
      const matches =
        observed.amount === expected.amount && observed.currency === expected.currency;
      return matches
        ? { status: RefundPartStatus.Succeeded, effect: 'SUCCEEDED' }
        : keep('ANOMALY');
    }
    if (observed.status === ProviderStatus.Failed) {
      return { status: RefundPartStatus.Failed, effect: 'FAILED' };
    }
    return keep('NONE');
  }
  if (current === RefundPartStatus.Succeeded) return keep(succeeded ? 'NONE' : 'ANOMALY');
  if (current === RefundPartStatus.Failed) return keep(succeeded ? 'ANOMALY' : 'NONE');
  return keep('NONE');
}
