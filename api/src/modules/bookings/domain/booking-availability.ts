import {
  Availability,
  CalendarEntry,
  CalendarEntryType,
  UnavailabilityReason,
} from '../../vehicles/domain/vehicle-calendar';

const ENTRY_REASONS: Record<CalendarEntryType, UnavailabilityReason> = {
  [CalendarEntryType.Reserved]: UnavailabilityReason.Booked,
  [CalendarEntryType.Blocked]: UnavailabilityReason.Blocked,
  [CalendarEntryType.Maintenance]: UnavailabilityReason.Maintenance,
};

const CALENDAR_REASONS = new Set(Object.values(ENTRY_REASONS));

export const conflictReasons = (conflicts: CalendarEntry[]): UnavailabilityReason[] => [
  ...new Set(conflicts.map((entry) => ENTRY_REASONS[entry.type])),
];

/** Disponibilité sans la réservation `bookingId` : une réservation ne se bloque pas elle-même. */
export function availabilityExcluding(availability: Availability, bookingId: string): Availability {
  const conflicts = availability.conflicts.filter((entry) => entry.id !== bookingId);
  const vehicleReasons = availability.reasons.filter((reason) => !CALENDAR_REASONS.has(reason));
  const reasons = [...vehicleReasons, ...conflictReasons(conflicts)];
  return { available: reasons.length === 0, reasons, conflicts };
}
