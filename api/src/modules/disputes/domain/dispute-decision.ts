import { assertAmount } from './dispute-qualification';
import { DisputeRuleError } from './dispute-rule-error';
import { DECIDED_STATUSES, DisputeStatus } from './dispute-status';

/** Types de décisions de MFC-11D §4 ; la transmission à l'assureur est en phase 2. */
export enum DecisionType {
  Rejected = 'REJECTED',
  Amicable = 'AMICABLE',
  PartialRetention = 'PARTIAL_RETENTION',
  FullRetention = 'FULL_RETENTION',
  Refund = 'REFUND',
  Compensation = 'COMPENSATION',
}

export interface DecisionInput {
  type: DecisionType;
  /** Dû par le locataire au propriétaire : pris sur la caution, le reste est à recouvrer. */
  ownerCompensation: number;
  /** Rendu au locataire sur le prix de la location. */
  renterRefund: number;
  depositAmount: number;
  /** Location encaissée, hors caution, pas encore remboursée. */
  refundableAmount: number;
  maxAmount: number;
}

export interface Settlement {
  ownerCompensation: number;
  retainedDepositAmount: number;
  /** Au-delà de la caution (D-055) : signalé au support, sans prélèvement automatique. */
  outstandingAmount: number;
  renterRefundAmount: number;
}

function assertConsistent({
  type,
  ownerCompensation: comp,
  renterRefund,
  depositAmount,
}: DecisionInput): void {
  const consistent = {
    [DecisionType.Rejected]: true,
    [DecisionType.Amicable]: true,
    [DecisionType.PartialRetention]: depositAmount > 0 && comp > 0 && comp < depositAmount,
    [DecisionType.FullRetention]: depositAmount > 0 && comp >= depositAmount,
    [DecisionType.Refund]: renterRefund > 0,
    [DecisionType.Compensation]: comp > 0,
  }[type];
  if (!consistent) throw new DisputeRuleError('DISPUTE_DECISION_INCONSISTENT', { type });
}

/** Impacts financiers de la décision (MFC-11D §5 « calcul des impacts »), en FCFA entiers. */
export function settle(input: DecisionInput): Settlement {
  assertAmount(input.ownerCompensation, input.maxAmount);
  assertAmount(input.renterRefund, input.maxAmount);
  if (input.renterRefund > input.refundableAmount) {
    throw new DisputeRuleError('DISPUTE_REFUND_TOO_HIGH', { max: input.refundableAmount });
  }
  assertConsistent(input);
  const retained = Math.min(input.ownerCompensation, input.depositAmount);
  return {
    ownerCompensation: input.ownerCompensation,
    retainedDepositAmount: retained,
    outstandingAmount: input.ownerCompensation - retained,
    renterRefundAmount: input.renterRefund,
  };
}

/** Recommandations et décisions sont motivées (MFC-11C §6, MFC-11D §6). */
export function assertReason(reason: string, minLength: number): void {
  if (reason.trim().length < minLength)
    throw new DisputeRuleError('DISPUTE_REASON_REQUIRED', { min: minLength });
}

/** Au-delà du seuil, la validation revient à une autre personne que l'auteur de la recommandation. */
export function assertFourEyes(input: {
  amount: number;
  threshold: number;
  recommenderId: string | null;
  validatorId: string;
}): void {
  if (input.amount >= input.threshold && input.recommenderId === input.validatorId) {
    throw new DisputeRuleError('DISPUTE_FOUR_EYES', { threshold: input.threshold });
  }
}

export function assertAppealReviewer(decidedBy: string | null, reviewerId: string): void {
  if (decidedBy === reviewerId) throw new DisputeRuleError('DISPUTE_APPEAL_SAME_REVIEWER');
}

export function assertAppeal(input: {
  status: DisputeStatus;
  final: boolean;
  deadline: Date | null;
  now: Date;
  appeals: number;
  maxAppeals: number;
  acceptedByActor: boolean;
}): void {
  if (input.final || !DECIDED_STATUSES.includes(input.status)) {
    throw new DisputeRuleError('DISPUTE_NOT_APPEALABLE');
  }
  if (input.acceptedByActor) throw new DisputeRuleError('DISPUTE_DECISION_ACCEPTED');
  if (!input.deadline || input.now.getTime() >= input.deadline.getTime()) {
    throw new DisputeRuleError('DISPUTE_APPEAL_CLOSED');
  }
  if (input.appeals >= input.maxAppeals)
    throw new DisputeRuleError('DISPUTE_APPEAL_LIMIT', { max: input.maxAppeals });
}

export type ExecutionOutcome = 'EXECUTE' | 'WAIT' | 'LAPSE';

/**
 * Une décision s'exécute à la fin du délai de recours, ou dès que les deux parties l'acceptent.
 * Un accord amiable n'engage que si les deux parties l'acceptent : à défaut, retour en médiation.
 */
export function executionDue(input: {
  type: DecisionType;
  final: boolean;
  renterAccepted: boolean;
  ownerAccepted: boolean;
  deadline: Date | null;
  now: Date;
}): ExecutionOutcome {
  if (input.final || (input.renterAccepted && input.ownerAccepted)) return 'EXECUTE';
  const over = input.deadline !== null && input.now.getTime() >= input.deadline.getTime();
  if (!over) return 'WAIT';
  return input.type === DecisionType.Amicable ? 'LAPSE' : 'EXECUTE';
}
