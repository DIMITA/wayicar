import { BookingPrice, percentOf } from './booking-price';
import { validateBookingPeriod } from './booking-deadlines';
import { BookingRuleError } from './booking-rule-error';
import { BookingStatus } from './booking-status';

const HOUR_MS = 3_600_000;

/** MFC-05C §4 : avant le départ, tout ; pendant la location, la prolongation seule. */
export enum ChangeKind {
  Modification = 'MODIFICATION',
  Extension = 'EXTENSION',
}

export enum ChangeStatus {
  /** Modification demandée, en attente de l'autre partie. */
  PendingApproval = 'PENDING_APPROVAL',
  /** Acceptée, paiement complémentaire attendu. */
  PendingPayment = 'PENDING_PAYMENT',
  Applied = 'APPLIED',
  Refused = 'REFUSED',
  Expired = 'EXPIRED',
  Cancelled = 'CANCELLED',
}

export const OPEN_CHANGE_STATUSES: readonly ChangeStatus[] = [
  ChangeStatus.PendingApproval,
  ChangeStatus.PendingPayment,
];

export interface BookingTerms {
  startAt: Date;
  endAt: Date;
  options: string[];
}

export interface ChangeRequestInput {
  status: BookingStatus;
  current: BookingTerms;
  requested: BookingTerms;
  now: Date;
  /** Délai minimum avant le départ pour modifier dates ou options (MFC-05C §6). */
  minHoursBeforeStart: number;
  minLeadMinutes: number;
}

const sameOptions = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join(',') === [...b].sort().join(',');

export function classifyChange(input: ChangeRequestInput): ChangeKind {
  const { current, requested, status, now } = input;
  if (status !== BookingStatus.Confirmed && status !== BookingStatus.InProgress) {
    throw new BookingRuleError('CHANGE_NOT_ALLOWED', { status });
  }
  if (requested.endAt.getTime() <= requested.startAt.getTime()) {
    throw new BookingRuleError('BOOKING_PERIOD_INVALID');
  }
  const startChanged = requested.startAt.getTime() !== current.startAt.getTime();
  const endChanged = requested.endAt.getTime() !== current.endAt.getTime();
  const optionsChanged = !sameOptions(requested.options, current.options);
  if (!startChanged && !endChanged && !optionsChanged) throw new BookingRuleError('CHANGE_EMPTY');

  const extension =
    !startChanged && !optionsChanged && requested.endAt.getTime() > current.endAt.getTime();
  if (extension) return ChangeKind.Extension;
  if (status === BookingStatus.InProgress) {
    throw new BookingRuleError('CHANGE_NOT_ALLOWED_DURING_RENTAL');
  }
  const hoursBeforeStart = (current.startAt.getTime() - now.getTime()) / HOUR_MS;
  if (hoursBeforeStart < input.minHoursBeforeStart) {
    throw new BookingRuleError('CHANGE_TOO_LATE', { minHours: input.minHoursBeforeStart });
  }
  validateBookingPeriod(requested, now, {
    minLeadMinutes: input.minLeadMinutes,
    horizonDays: Number.POSITIVE_INFINITY,
  });
  return ChangeKind.Modification;
}

export interface ChangeSettlement {
  /** Écart sur ce que paie le locataire, caution exclue : positif = supplément. */
  difference: number;
  chargeAmount: number;
  refundAmount: number;
}

/**
 * Paiement complémentaire ou remboursement (MFC-05C §5). Une baisse est un remboursement partiel :
 * la politique d'annulation de la réservation s'y applique.
 */
export function changeSettlement(
  previous: BookingPrice,
  next: BookingPrice,
  refundPercent: number,
): ChangeSettlement {
  const paidBefore = previous.subtotal + previous.serviceFeeAmount;
  const paidAfter = next.subtotal + next.serviceFeeAmount;
  const difference = paidAfter - paidBefore;
  return {
    difference,
    chargeAmount: Math.max(0, difference),
    refundAmount: difference < 0 ? percentOf(-difference, refundPercent) : 0,
  };
}
