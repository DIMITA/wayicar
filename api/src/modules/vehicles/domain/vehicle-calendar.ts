import { VehicleRuleError } from './vehicle-rule-error';
import { VehicleStatus } from './vehicle-status';

/** Période semi-ouverte [startAt, endAt[ ; endAt null = sans fin connue (immobilisation). */
export interface Period {
  startAt: Date;
  endAt: Date | null;
}

export interface ClosedPeriod {
  startAt: Date;
  endAt: Date;
}

/** Types de période du calendrier (MFC-03D §4 et §7). */
export enum CalendarEntryType {
  Reserved = 'RESERVED',
  Blocked = 'BLOCKED',
  Maintenance = 'MAINTENANCE',
}

export interface CalendarEntry extends Period {
  id: string;
  type: CalendarEntryType;
}

export enum UnavailabilityReason {
  NotPublished = 'VEHICLE_NOT_PUBLISHED',
  Suspended = 'VEHICLE_SUSPENDED',
  DocumentsExpired = 'DOCUMENTS_EXPIRED',
  OwnerNotVerified = 'OWNER_NOT_VERIFIED',
  Booked = 'BOOKED',
  Blocked = 'BLOCKED',
  Maintenance = 'MAINTENANCE',
}

const DAY_MS = 86_400_000;
const end = (period: Period) => period.endAt?.getTime() ?? Number.POSITIVE_INFINITY;

export function overlaps(a: Period, b: Period): boolean {
  return a.startAt.getTime() < end(b) && b.startAt.getTime() < end(a);
}

export function validatePeriod(period: Period, now: Date, horizonDays: number): void {
  if (period.endAt && period.endAt <= period.startAt) {
    throw new VehicleRuleError('PERIOD_INVALID');
  }
  if (period.endAt && period.endAt <= now) throw new VehicleRuleError('PERIOD_IN_PAST');
  if (period.startAt.getTime() > now.getTime() + horizonDays * DAY_MS) {
    throw new VehicleRuleError('PERIOD_TOO_FAR', { horizonDays });
  }
}

export interface VehicleState {
  status: VehicleStatus;
  documentsValid: boolean;
  ownerVerified: boolean;
}

export function vehicleUnavailability(state: VehicleState): UnavailabilityReason[] {
  const reasons: UnavailabilityReason[] = [];
  if (state.status === VehicleStatus.Suspended) reasons.push(UnavailabilityReason.Suspended);
  else if (state.status !== VehicleStatus.Published) {
    reasons.push(UnavailabilityReason.NotPublished);
  }
  if (!state.documentsValid) reasons.push(UnavailabilityReason.DocumentsExpired);
  if (!state.ownerVerified) reasons.push(UnavailabilityReason.OwnerNotVerified);
  return reasons;
}

const ENTRY_REASON: Record<CalendarEntryType, UnavailabilityReason> = {
  [CalendarEntryType.Reserved]: UnavailabilityReason.Booked,
  [CalendarEntryType.Blocked]: UnavailabilityReason.Blocked,
  [CalendarEntryType.Maintenance]: UnavailabilityReason.Maintenance,
};

export interface Availability {
  available: boolean;
  reasons: UnavailabilityReason[];
  conflicts: CalendarEntry[];
}

export function availability(
  range: ClosedPeriod,
  vehicleReasons: UnavailabilityReason[],
  entries: CalendarEntry[],
): Availability {
  const conflicts = entries.filter((entry) => overlaps(range, entry));
  const reasons = [
    ...vehicleReasons,
    ...new Set(conflicts.map((entry) => ENTRY_REASON[entry.type])),
  ];
  return { available: reasons.length === 0, reasons, conflicts };
}

export function entriesWithin<T extends CalendarEntry>(range: ClosedPeriod, entries: T[]): T[] {
  return entries
    .filter((entry) => overlaps(range, entry))
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}
