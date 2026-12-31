import { BookingStatus } from '../../bookings/domain/booking-status';
import { ObservedTransaction, ProviderStatus } from './charge-status';
import { PaymentRuleError } from './payment-rule-error';

/** Versement au propriétaire (MFC-06E §7). « À calculer » : solde lu dans le journal, sans ligne. */
export enum PayoutStatus {
  /** Retenu : conditions du propriétaire non réunies (coordonnées, KYC). */
  Held = 'HELD',
  /** Prêt au versement : montant réservé dans le journal. */
  Ready = 'READY',
  InProgress = 'IN_PROGRESS',
  Paid = 'PAID',
  Failed = 'FAILED',
}

/** Pourquoi le dû d'une réservation n'est pas encore versable. */
export enum PayoutWait {
  NotFinished = 'BOOKING_NOT_FINISHED',
  Delay = 'PAYOUT_DELAY',
  Dispute = 'DISPUTE_OPEN',
  RefundInProgress = 'REFUND_IN_PROGRESS',
  HeldByAdmin = 'HELD_BY_ADMIN',
}

export enum PayoutBlocker {
  AccountMissing = 'PAYOUT_ACCOUNT_MISSING',
  KycNotVerified = 'KYC_NOT_VERIFIED',
  /** Contrôle anti-fraude (D-099) : l'administration doit lever l'alerte. */
  RiskRefused = 'RISK_REFUSED',
}

const HOUR_MS = 3_600_000;
/** Réservations closes sans location : la part conservée (annulation tardive) est versable. */
const CLOSED_WITHOUT_RENTAL: BookingStatus[] = [
  BookingStatus.Cancelled,
  BookingStatus.Expired,
  BookingStatus.Refused,
];

export function bookingPayoutWait(
  booking: { status: BookingStatus; checkedOutAt: Date | null },
  context: { now: Date; payoutDelayHours: number; openRefunds: boolean; held: boolean },
): PayoutWait | null {
  if (context.held) return PayoutWait.HeldByAdmin;
  if (booking.status === BookingStatus.Disputed) return PayoutWait.Dispute;
  if (context.openRefunds) return PayoutWait.RefundInProgress;
  if (CLOSED_WITHOUT_RENTAL.includes(booking.status)) return null;
  if (booking.status !== BookingStatus.Completed || !booking.checkedOutAt) {
    return PayoutWait.NotFinished;
  }
  const payableAt = booking.checkedOutAt.getTime() + context.payoutDelayHours * HOUR_MS;
  return payableAt > context.now.getTime() ? PayoutWait.Delay : null;
}

export function payoutBlockers(owner: { hasAccount: boolean; kycVerified: boolean }) {
  const blockers: PayoutBlocker[] = [];
  if (!owner.hasAccount) blockers.push(PayoutBlocker.AccountMissing);
  if (!owner.kycVerified) blockers.push(PayoutBlocker.KycNotVerified);
  return blockers;
}

export interface PayoutItem {
  bookingId: string;
  /** Absent des versements créés avant son ajout. */
  bookingReference?: string;
  amount: number;
}

/** Net à verser : soldes versables, dettes comprises ; rien sous le minimum. */
export function payoutItems(
  balances: { bookingId: string; reference: string; balance: number }[],
  minAmount: number,
): { total: number; items: PayoutItem[] } {
  const items = balances
    .filter((entry) => entry.balance !== 0)
    .map((entry) => ({
      bookingId: entry.bookingId,
      bookingReference: entry.reference,
      amount: entry.balance,
    }));
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  if (total <= 0 || total < minAmount) return { total: 0, items: [] };
  return { total, items };
}

/**
 * Nouveaux essais automatiques après échec : espacés selon `delaysMinutes`, puis arrêt jusqu'à une
 * action du propriétaire (coordonnées) ou du staff. `failures` : échecs depuis le dernier succès.
 */
export function nextPayoutAttempt(
  failures: Date[],
  delaysMinutes: number[],
): { retry: boolean; at: Date | null } {
  if (!failures.length) return { retry: true, at: null };
  if (failures.length > delaysMinutes.length) return { retry: false, at: null };
  const last = Math.max(...failures.map((failure) => failure.getTime()));
  return { retry: true, at: new Date(last + delaysMinutes[failures.length - 1] * 60_000) };
}

const forbidden = (from: PayoutStatus) =>
  new PaymentRuleError('PAYOUT_TRANSITION_FORBIDDEN', { from });

export function releasePayout(current: PayoutStatus): PayoutStatus {
  if (current !== PayoutStatus.Held) throw forbidden(current);
  return PayoutStatus.Ready;
}

export function submitPayout(current: PayoutStatus, accepted: boolean): PayoutStatus {
  if (current !== PayoutStatus.Ready) throw forbidden(current);
  return accepted ? PayoutStatus.InProgress : PayoutStatus.Failed;
}

export type PayoutEffect = 'NONE' | 'PAID' | 'FAILED' | 'ANOMALY';

export function reconcilePayout(
  current: PayoutStatus,
  observed: ObservedTransaction,
  expected: { amount: number; currency: string },
): { status: PayoutStatus; effect: PayoutEffect } {
  const succeeded = observed.status === ProviderStatus.Succeeded;
  const keep = (effect: PayoutEffect) => ({ status: current, effect });
  if (current === PayoutStatus.InProgress) {
    if (succeeded) {
      const matches =
        observed.amount === expected.amount && observed.currency === expected.currency;
      return matches ? { status: PayoutStatus.Paid, effect: 'PAID' } : keep('ANOMALY');
    }
    if (observed.status === ProviderStatus.Failed) {
      return { status: PayoutStatus.Failed, effect: 'FAILED' };
    }
    return keep('NONE');
  }
  if (current === PayoutStatus.Paid) return keep(succeeded ? 'NONE' : 'ANOMALY');
  if (current === PayoutStatus.Failed) return keep(succeeded ? 'ANOMALY' : 'NONE');
  return keep('NONE');
}
