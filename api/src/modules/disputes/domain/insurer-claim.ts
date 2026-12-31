import { DisputeRuleError } from './dispute-rule-error';

/** Suivi d'un sinistre transmis à l'assureur (MFC-11D §4, MFC-12J). */
export enum InsurerClaimStatus {
  Sent = 'SENT',
  Accepted = 'ACCEPTED',
  Refused = 'REFUSED',
  /** Indemnité versée par l'assureur, hors de Wayicar. */
  Settled = 'SETTLED',
}

export const OPEN_CLAIM_STATUSES = [InsurerClaimStatus.Sent, InsurerClaimStatus.Accepted];

const NEXT: Record<InsurerClaimStatus, InsurerClaimStatus[]> = {
  [InsurerClaimStatus.Sent]: [InsurerClaimStatus.Accepted, InsurerClaimStatus.Refused],
  [InsurerClaimStatus.Accepted]: [InsurerClaimStatus.Settled, InsurerClaimStatus.Refused],
  [InsurerClaimStatus.Refused]: [],
  [InsurerClaimStatus.Settled]: [],
};

/** L'assureur répond, puis indemnise : le montant n'est connu qu'au règlement. */
export function answerClaim(
  current: InsurerClaimStatus,
  next: InsurerClaimStatus,
  settledAmount: number | null,
): void {
  if (!NEXT[current].includes(next)) {
    throw new DisputeRuleError('INSURER_CLAIM_TRANSITION_INVALID');
  }
  if ((next === InsurerClaimStatus.Settled) !== (settledAmount !== null)) {
    throw new DisputeRuleError('INSURER_CLAIM_AMOUNT_REQUIRED');
  }
}
