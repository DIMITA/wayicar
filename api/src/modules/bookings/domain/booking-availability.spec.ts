import { CalendarEntryType, UnavailabilityReason } from '../../vehicles/domain/vehicle-calendar';
import { availabilityExcluding } from './booking-availability';

const entry = (id: string, type: CalendarEntryType) => ({
  id,
  type,
  startAt: new Date('2026-11-02T08:00:00Z'),
  endAt: new Date('2026-11-04T08:00:00Z'),
});

describe('availabilityExcluding (MFC-05C : la réservation modifiée ne se bloque pas elle-même)', () => {
  it('ignore la réservation concernée', () => {
    const result = availabilityExcluding(
      {
        available: false,
        reasons: [UnavailabilityReason.Booked],
        conflicts: [entry('own', CalendarEntryType.Reserved)],
      },
      'own',
    );
    expect(result).toEqual({ available: true, reasons: [], conflicts: [] });
  });

  it('garde les autres conflits et les motifs liés au véhicule', () => {
    const result = availabilityExcluding(
      {
        available: false,
        reasons: [
          UnavailabilityReason.Suspended,
          UnavailabilityReason.Booked,
          UnavailabilityReason.Blocked,
        ],
        conflicts: [
          entry('own', CalendarEntryType.Reserved),
          entry('block', CalendarEntryType.Blocked),
        ],
      },
      'own',
    );
    expect(result.available).toBe(false);
    expect(result.reasons).toEqual([UnavailabilityReason.Suspended, UnavailabilityReason.Blocked]);
    expect(result.conflicts.map((c) => c.id)).toEqual(['block']);
  });
});
