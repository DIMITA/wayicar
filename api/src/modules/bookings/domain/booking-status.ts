import { BookingRuleError } from './booking-rule-error';

/**
 * Statuts de MFC-05 §8, MFC-05A §7 et MFC-05B §7, avec le paiement après l'accord (D-002).
 * « Brouillon » n'est pas persisté : le devis (POST /bookings/quote) en tient lieu.
 * « Litige » (MFC-05G §7) est porté par DISPUTED.
 */
export enum BookingStatus {
  /** En attente de la réponse du propriétaire. */
  PendingOwner = 'PENDING_OWNER',
  /** Acceptée (ou réservation instantanée), en attente du paiement. */
  PendingPayment = 'PENDING_PAYMENT',
  Confirmed = 'CONFIRMED',
  InProgress = 'IN_PROGRESS',
  Completed = 'COMPLETED',
  Disputed = 'DISPUTED',
  Refused = 'REFUSED',
  Cancelled = 'CANCELLED',
  Expired = 'EXPIRED',
}

export enum BookingAction {
  Accept = 'ACCEPT',
  Refuse = 'REFUSE',
  Expire = 'EXPIRE',
  ConfirmPayment = 'CONFIRM_PAYMENT',
  Cancel = 'CANCEL',
  Start = 'START',
  Complete = 'COMPLETE',
  OpenDispute = 'OPEN_DISPUTE',
  ResolveDispute = 'RESOLVE_DISPUTE',
}

/** Auteur d'une action. */
export enum BookingParty {
  Renter = 'RENTER',
  Owner = 'OWNER',
  Admin = 'ADMIN',
  System = 'SYSTEM',
}

const S = BookingStatus;
const A = BookingAction;

const TRANSITIONS: Record<BookingAction, { from: readonly BookingStatus[]; to: BookingStatus }> = {
  [A.Accept]: { from: [S.PendingOwner], to: S.PendingPayment },
  [A.Refuse]: { from: [S.PendingOwner], to: S.Refused },
  [A.Expire]: { from: [S.PendingOwner, S.PendingPayment], to: S.Expired },
  [A.ConfirmPayment]: { from: [S.PendingPayment], to: S.Confirmed },
  [A.Cancel]: { from: [S.PendingOwner, S.PendingPayment, S.Confirmed], to: S.Cancelled },
  [A.Start]: { from: [S.Confirmed], to: S.InProgress },
  [A.Complete]: { from: [S.InProgress], to: S.Completed },
  [A.OpenDispute]: { from: [S.Completed], to: S.Disputed },
  [A.ResolveDispute]: { from: [S.Disputed], to: S.Completed },
};

/** Statuts qui occupent le calendrier du véhicule (contrainte d'exclusion en base). */
export const HOLDING_STATUSES: readonly BookingStatus[] = [
  S.PendingOwner,
  S.PendingPayment,
  S.Confirmed,
  S.InProgress,
];

/** Réservation en cours ou litige ouvert : bloque la désactivation du compte (RM-PROF-006). */
export const ENGAGED_STATUSES: readonly BookingStatus[] = [...HOLDING_STATUSES, S.Disputed];

export function nextBookingStatus(from: BookingStatus, action: BookingAction): BookingStatus {
  const transition = TRANSITIONS[action];
  if (!transition.from.includes(from)) {
    throw new BookingRuleError('BOOKING_TRANSITION_FORBIDDEN', { from, action });
  }
  return transition.to;
}

export function initialStatus(instantBooking: boolean): BookingStatus {
  return instantBooking ? S.PendingPayment : S.PendingOwner;
}

export const holdsCalendar = (status: BookingStatus) => HOLDING_STATUSES.includes(status);
export const isEngaged = (status: BookingStatus) => ENGAGED_STATUSES.includes(status);
