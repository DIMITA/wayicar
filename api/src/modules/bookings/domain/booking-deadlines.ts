import { BookingRuleError } from './booking-rule-error';
import { BookingStatus } from './booking-status';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const earliest = (a: Date, b: Date) => (a.getTime() <= b.getTime() ? a : b);

/** Échéance de réponse du propriétaire (MFC-05B §6, D-003), jamais après le départ. */
export function ownerResponseDeadline(requestedAt: Date, startAt: Date, hours: number): Date {
  return earliest(new Date(requestedAt.getTime() + hours * HOUR_MS), startAt);
}

/** Échéance de paiement après l'accord (D-002), jamais après le départ. */
export function paymentDeadline(acceptedAt: Date, startAt: Date, minutes: number): Date {
  return earliest(new Date(acceptedAt.getTime() + minutes * MINUTE_MS), startAt);
}

export interface DeadlineState {
  status: BookingStatus;
  responseDeadline: Date | null;
  paymentDeadline: Date | null;
}

/** Échéance dépassée : la demande ou l'acceptation doit expirer (RG-BOOK-02, WF-11). */
export function isOverdue(state: DeadlineState, now: Date): boolean {
  const deadline =
    state.status === BookingStatus.PendingOwner
      ? state.responseDeadline
      : state.status === BookingStatus.PendingPayment
        ? state.paymentDeadline
        : null;
  return deadline !== null && deadline.getTime() <= now.getTime();
}

export interface PeriodRules {
  minLeadMinutes: number;
  horizonDays: number;
}

export function validateBookingPeriod(
  period: { startAt: Date; endAt: Date },
  now: Date,
  rules: PeriodRules,
): void {
  if (period.endAt.getTime() <= period.startAt.getTime()) {
    throw new BookingRuleError('BOOKING_PERIOD_INVALID');
  }
  if (period.startAt.getTime() < now.getTime() + rules.minLeadMinutes * MINUTE_MS) {
    throw new BookingRuleError('BOOKING_START_TOO_SOON', { minLeadMinutes: rules.minLeadMinutes });
  }
  if (period.startAt.getTime() > now.getTime() + rules.horizonDays * DAY_MS) {
    throw new BookingRuleError('BOOKING_START_TOO_FAR', { horizonDays: rules.horizonDays });
  }
}

/** Le check-in s'ouvre quelques heures avant le départ (MFC-05E §5). */
export function assertCheckInOpen(startAt: Date, now: Date, opensHoursBefore: number): void {
  if (now.getTime() < startAt.getTime() - opensHoursBefore * HOUR_MS) {
    throw new BookingRuleError('CHECK_IN_NOT_OPEN', {
      opensAt: new Date(startAt.getTime() - opensHoursBefore * HOUR_MS),
    });
  }
}

export function disputeWindowEnd(checkedOutAt: Date, hours: number): Date {
  return new Date(checkedOutAt.getTime() + hours * HOUR_MS);
}

/** Contestation possible jusqu'à la fin du délai suivant le check-out (MFC-06C §6, RG-PAY-04). */
export function assertDisputeWindowOpen(checkedOutAt: Date, now: Date, hours: number): void {
  if (now.getTime() >= disputeWindowEnd(checkedOutAt, hours).getTime()) {
    throw new BookingRuleError('DISPUTE_WINDOW_CLOSED', { hours });
  }
}

export const hoursBetween = (from: Date, to: Date) => (to.getTime() - from.getTime()) / HOUR_MS;
