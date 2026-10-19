import {
  availability,
  CalendarEntry,
  CalendarEntryType,
  entriesWithin,
  overlaps,
  UnavailabilityReason,
  validatePeriod,
  vehicleUnavailability,
} from './vehicle-calendar';
import { VehicleRuleError } from './vehicle-rule-error';
import { VehicleStatus } from './vehicle-status';

const at = (iso: string) => new Date(iso);
const now = at('2026-10-20T10:00:00Z');

const ruleCode = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof VehicleRuleError) return error.code;
    throw error;
  }
  return null;
};

describe('overlaps (périodes semi-ouvertes [début, fin[)', () => {
  const period = { startAt: at('2026-11-01T08:00:00Z'), endAt: at('2026-11-03T08:00:00Z') };

  it('détecte un chevauchement', () => {
    expect(
      overlaps(period, { startAt: at('2026-11-02T00:00:00Z'), endAt: at('2026-11-05T00:00:00Z') }),
    ).toBe(true);
  });

  it('accepte deux périodes bout à bout (restitution puis départ)', () => {
    expect(
      overlaps(period, { startAt: at('2026-11-03T08:00:00Z'), endAt: at('2026-11-04T08:00:00Z') }),
    ).toBe(false);
  });

  it('traite une fin absente comme une période ouverte', () => {
    expect(overlaps(period, { startAt: at('2026-10-01T00:00:00Z'), endAt: null })).toBe(true);
  });
});

describe('validatePeriod (MFC-03D §8)', () => {
  it('refuse une fin antérieure ou égale au début', () => {
    expect(
      ruleCode(() =>
        validatePeriod(
          { startAt: at('2026-11-02T00:00:00Z'), endAt: at('2026-11-01T00:00:00Z') },
          now,
          365,
        ),
      ),
    ).toBe('PERIOD_INVALID');
  });

  it('refuse une période entièrement passée', () => {
    expect(
      ruleCode(() =>
        validatePeriod(
          { startAt: at('2026-10-01T00:00:00Z'), endAt: at('2026-10-02T00:00:00Z') },
          now,
          365,
        ),
      ),
    ).toBe('PERIOD_IN_PAST');
  });

  it('refuse une période au-delà de l’horizon du calendrier', () => {
    expect(
      ruleCode(() =>
        validatePeriod(
          { startAt: at('2028-01-01T00:00:00Z'), endAt: at('2028-01-02T00:00:00Z') },
          now,
          365,
        ),
      ),
    ).toBe('PERIOD_TOO_FAR');
  });

  it('accepte une période en cours', () => {
    expect(
      ruleCode(() =>
        validatePeriod(
          { startAt: at('2026-10-19T00:00:00Z'), endAt: at('2026-10-25T00:00:00Z') },
          now,
          365,
        ),
      ),
    ).toBeNull();
  });
});

describe('vehicleUnavailability (MFC-03D §6, BR-02, RG-SRCH-01)', () => {
  const ok = { status: VehicleStatus.Published, documentsValid: true, ownerVerified: true };

  it('un véhicule publié, conforme, au propriétaire vérifié est réservable', () => {
    expect(vehicleUnavailability(ok)).toEqual([]);
  });

  it('un véhicule non publié ne l’est pas', () => {
    expect(vehicleUnavailability({ ...ok, status: VehicleStatus.Draft })).toEqual([
      UnavailabilityReason.NotPublished,
    ]);
  });

  it('un véhicule suspendu ne l’est pas', () => {
    expect(vehicleUnavailability({ ...ok, status: VehicleStatus.Suspended })).toEqual([
      UnavailabilityReason.Suspended,
    ]);
  });

  it('des documents expirés le rendent indisponible', () => {
    expect(vehicleUnavailability({ ...ok, documentsValid: false })).toEqual([
      UnavailabilityReason.DocumentsExpired,
    ]);
  });

  it('un propriétaire dont le KYC n’est plus valide le rend indisponible', () => {
    expect(vehicleUnavailability({ ...ok, ownerVerified: false })).toEqual([
      UnavailabilityReason.OwnerNotVerified,
    ]);
  });
});

describe('availability', () => {
  const entry = (type: CalendarEntryType, start: string, end: string | null): CalendarEntry => ({
    id: `${type}-${start}`,
    type,
    startAt: at(start),
    endAt: end ? at(end) : null,
  });
  const range = { startAt: at('2026-11-01T08:00:00Z'), endAt: at('2026-11-04T08:00:00Z') };

  it('disponible sans conflit', () => {
    expect(availability(range, [], [])).toEqual({ available: true, reasons: [], conflicts: [] });
  });

  it('une maintenance rend le véhicule indisponible (BR-02)', () => {
    const maintenance = entry(CalendarEntryType.Maintenance, '2026-11-02T00:00:00Z', null);
    expect(availability(range, [], [maintenance])).toEqual({
      available: false,
      reasons: [UnavailabilityReason.Maintenance],
      conflicts: [maintenance],
    });
  });

  it('un blocage manuel prime sur une nouvelle demande (MFC-03D §6)', () => {
    const block = entry(CalendarEntryType.Blocked, '2026-11-03T00:00:00Z', '2026-11-10T00:00:00Z');
    expect(availability(range, [], [block]).reasons).toEqual([UnavailabilityReason.Blocked]);
  });

  it('une réservation bloque la période', () => {
    const booking = entry(
      CalendarEntryType.Reserved,
      '2026-10-30T08:00:00Z',
      '2026-11-01T09:00:00Z',
    );
    expect(availability(range, [], [booking]).reasons).toEqual([UnavailabilityReason.Booked]);
  });

  it('cumule les raisons propres au véhicule', () => {
    expect(availability(range, [UnavailabilityReason.Suspended], []).available).toBe(false);
  });
});

describe('entriesWithin', () => {
  it('ne garde que les entrées qui touchent la fenêtre, triées par début', () => {
    const late = {
      id: 'b',
      type: CalendarEntryType.Blocked,
      startAt: at('2026-11-05T00:00:00Z'),
      endAt: at('2026-11-06T00:00:00Z'),
    };
    const early = { ...late, id: 'a', startAt: at('2026-11-01T00:00:00Z') };
    const outside = {
      ...late,
      id: 'c',
      startAt: at('2027-01-01T00:00:00Z'),
      endAt: at('2027-01-02T00:00:00Z'),
    };
    expect(
      entriesWithin({ startAt: at('2026-11-01T00:00:00Z'), endAt: at('2026-12-01T00:00:00Z') }, [
        late,
        outside,
        early,
      ]).map((e) => e.id),
    ).toEqual(['a', 'b']);
  });
});
