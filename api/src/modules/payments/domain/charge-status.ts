import { PaymentRuleError } from './payment-rule-error';

/**
 * Encaissement auprès du prestataire (CLAUDE.md, WF statuts transverses, MFC-06A §7) :
 * INITIATED → PENDING → SUCCEEDED | FAILED | TIMEOUT, puis PARTIALLY_REFUNDED → REFUNDED.
 * CANCELLED : demande devenue sans objet avant son échéance (réservation annulée).
 */
export enum ChargeStatus {
  /** Enregistré, session pas encore ouverte chez le prestataire. */
  Initiated = 'INITIATED',
  /** Session ouverte : le payeur doit valider sur son téléphone. */
  Pending = 'PENDING',
  Succeeded = 'SUCCEEDED',
  Failed = 'FAILED',
  /** Échéance de la réservation dépassée sans confirmation. */
  Timeout = 'TIMEOUT',
  Cancelled = 'CANCELLED',
  PartiallyRefunded = 'PARTIALLY_REFUNDED',
  Refunded = 'REFUNDED',
}

/** Statut d'une opération tel que le prestataire le renvoie à la vérification. */
export enum ProviderStatus {
  Pending = 'PENDING',
  Succeeded = 'SUCCEEDED',
  Failed = 'FAILED',
}

export interface ObservedTransaction {
  status: ProviderStatus;
  amount: number;
  currency: string;
  /** Motif de refus du prestataire (fonds insuffisants, numéro invalide…). */
  failureReason?: string;
  /** Frais retenus par le prestataire sur l'opération. */
  fees?: number;
  /** Notre identifiant d'encaissement, tel que le prestataire l'a reçu du SDK. */
  chargeId?: string;
}

export type ChargeEffect = 'NONE' | 'PAID' | 'FAILED' | 'TIMED_OUT' | 'ANOMALY';

export interface ChargeDecision {
  status: ChargeStatus;
  effect: ChargeEffect;
}

const OPEN: ChargeStatus[] = [ChargeStatus.Initiated, ChargeStatus.Pending];
/** Clôtures décidées par Wayicar, pas par le prestataire : un encaissement tardif reste possible. */
const CLOSED_LOCALLY: ChargeStatus[] = [ChargeStatus.Timeout, ChargeStatus.Cancelled];
const CAPTURED: ChargeStatus[] = [
  ChargeStatus.Succeeded,
  ChargeStatus.PartiallyRefunded,
  ChargeStatus.Refunded,
];

export const isOpenCharge = (status: ChargeStatus) => OPEN.includes(status);

export function submitCharge(current: ChargeStatus, opened: boolean): ChargeStatus {
  if (current !== ChargeStatus.Initiated) {
    throw new PaymentRuleError('PAYMENT_TRANSITION_FORBIDDEN', { from: current });
  }
  return opened ? ChargeStatus.Pending : ChargeStatus.Failed;
}

const keep = (status: ChargeStatus, effect: ChargeEffect = 'NONE'): ChargeDecision => ({
  status,
  effect,
});

/**
 * Applique le statut vérifié auprès du prestataire. Idempotent : un statut déjà appliqué ne
 * produit aucun effet. Un encaissement n'est jamais confirmé si le montant ou la devise diffère.
 */
export function reconcileCharge(
  current: ChargeStatus,
  observed: ObservedTransaction,
  expected: { amount: number; currency: string },
  context: { expired: boolean },
): ChargeDecision {
  const succeeded = observed.status === ProviderStatus.Succeeded;
  if (
    succeeded &&
    (observed.amount !== expected.amount || observed.currency !== expected.currency) &&
    !CAPTURED.includes(current)
  ) {
    return keep(current, 'ANOMALY');
  }
  if (OPEN.includes(current)) {
    if (succeeded) return keep(ChargeStatus.Succeeded, 'PAID');
    if (observed.status === ProviderStatus.Failed) return keep(ChargeStatus.Failed, 'FAILED');
    return context.expired ? keep(ChargeStatus.Timeout, 'TIMED_OUT') : keep(current);
  }
  if (CLOSED_LOCALLY.includes(current)) {
    return succeeded ? keep(ChargeStatus.Succeeded, 'PAID') : keep(current);
  }
  if (current === ChargeStatus.Failed) return keep(current, succeeded ? 'ANOMALY' : 'NONE');
  return keep(current, succeeded ? 'NONE' : 'ANOMALY');
}

export function cancelCharge(current: ChargeStatus, expired: boolean): ChargeStatus {
  if (!OPEN.includes(current)) return current;
  return expired ? ChargeStatus.Timeout : ChargeStatus.Cancelled;
}

export interface RefundableCharge {
  amount: number;
  refundedAmount: number;
  status: ChargeStatus;
}

export function applyRefund(
  charge: RefundableCharge,
  amount: number,
): { refundedAmount: number; status: ChargeStatus } {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new PaymentRuleError('REFUND_AMOUNT_INVALID', { amount });
  }
  if (![ChargeStatus.Succeeded, ChargeStatus.PartiallyRefunded].includes(charge.status)) {
    throw new PaymentRuleError('REFUND_NOT_ALLOWED', { status: charge.status });
  }
  const refundedAmount = charge.refundedAmount + amount;
  if (refundedAmount > charge.amount) {
    throw new PaymentRuleError('REFUND_EXCEEDS_CHARGE', {
      refundable: charge.amount - charge.refundedAmount,
    });
  }
  return {
    refundedAmount,
    status:
      refundedAmount === charge.amount ? ChargeStatus.Refunded : ChargeStatus.PartiallyRefunded,
  };
}
