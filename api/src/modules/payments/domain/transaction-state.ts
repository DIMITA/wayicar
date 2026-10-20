import { ChargeStatus } from './charge-status';
import { PayoutStatus } from './payout';
import { RefundStatus } from './refund';

/** Statut commun de l'historique (MFC-06F §7) ; le statut détaillé reste fourni. */
export enum TransactionState {
  Pending = 'PENDING',
  Succeeded = 'SUCCEEDED',
  Failed = 'FAILED',
  Cancelled = 'CANCELLED',
  Refunded = 'REFUNDED',
}

const S = TransactionState;

const STATES: Record<string, TransactionState> = {
  [`CHARGE:${ChargeStatus.Initiated}`]: S.Pending,
  [`CHARGE:${ChargeStatus.Pending}`]: S.Pending,
  [`CHARGE:${ChargeStatus.Succeeded}`]: S.Succeeded,
  [`CHARGE:${ChargeStatus.Failed}`]: S.Failed,
  [`CHARGE:${ChargeStatus.Timeout}`]: S.Failed,
  [`CHARGE:${ChargeStatus.Cancelled}`]: S.Cancelled,
  [`CHARGE:${ChargeStatus.PartiallyRefunded}`]: S.Refunded,
  [`CHARGE:${ChargeStatus.Refunded}`]: S.Refunded,
  [`REFUND:${RefundStatus.Requested}`]: S.Pending,
  [`REFUND:${RefundStatus.InProgress}`]: S.Pending,
  [`REFUND:${RefundStatus.Refunded}`]: S.Succeeded,
  [`REFUND:${RefundStatus.Failed}`]: S.Failed,
  [`PAYOUT:${PayoutStatus.Held}`]: S.Pending,
  [`PAYOUT:${PayoutStatus.Ready}`]: S.Pending,
  [`PAYOUT:${PayoutStatus.InProgress}`]: S.Pending,
  [`PAYOUT:${PayoutStatus.Paid}`]: S.Succeeded,
  [`PAYOUT:${PayoutStatus.Failed}`]: S.Failed,
};

export function transactionState(type: string, status: string): TransactionState {
  const family = type === 'DEPOSIT_SETTLEMENT' ? 'REFUND' : type;
  return STATES[`${family}:${status}`] ?? S.Pending;
}
