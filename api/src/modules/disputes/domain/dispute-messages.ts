import { DisputeRuleError } from './dispute-rule-error';
import { DisputeStatus as S } from './dispute-status';

export interface MessageLimits {
  maxLength: number;
  maxPerDispute: number;
  /** Messages d'une même personne par heure glissante. */
  maxPerHour: number;
}

const CLOSED: readonly S[] = [S.PaymentInProgress, S.Closed];

/** Messagerie du dossier (MFC-11C §3) : bornée pour éviter les fils interminables. */
export function assertMessage(input: {
  body: string;
  status: S;
  count: number;
  recentByAuthor: number;
  limits: MessageLimits;
}): void {
  const { limits } = input;
  if (CLOSED.includes(input.status)) throw new DisputeRuleError('DISPUTE_CLOSED_FOR_MESSAGES');
  const length = input.body.trim().length;
  if (!length) throw new DisputeRuleError('DISPUTE_MESSAGE_REQUIRED');
  if (length > limits.maxLength)
    throw new DisputeRuleError('DISPUTE_MESSAGE_TOO_LONG', { max: limits.maxLength });
  if (input.count >= limits.maxPerDispute) {
    throw new DisputeRuleError('DISPUTE_MESSAGE_LIMIT', { max: limits.maxPerDispute });
  }
  if (input.recentByAuthor >= limits.maxPerHour) {
    throw new DisputeRuleError('DISPUTE_MESSAGE_RATE', { max: limits.maxPerHour });
  }
}
