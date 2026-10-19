import {
  closeEvent,
  extendEvent,
  isScheduledType,
  isStaffOnlyType,
  MaintenanceEvent,
  MaintenanceState,
  maintenanceStatus,
  MaintenanceType,
  resolveEvent,
} from './vehicle-maintenance';
import { VehicleRuleError } from './vehicle-rule-error';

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

const event = (overrides: Partial<MaintenanceEvent> = {}): MaintenanceEvent => ({
  type: MaintenanceType.Breakdown,
  state: MaintenanceState.Open,
  startAt: at('2026-10-19T08:00:00Z'),
  endAt: at('2026-10-25T08:00:00Z'),
  ...overrides,
});

describe('maintenanceStatus (MFC-03H §7)', () => {
  it('Planifiée avant son début', () => {
    expect(
      maintenanceStatus(event({ startAt: at('2026-11-01T00:00:00Z'), endAt: null }), now),
    ).toBe('PLANNED');
  });

  it('En cours pendant la période prévue', () => {
    expect(maintenanceStatus(event(), now)).toBe('IN_PROGRESS');
  });

  it('Immobilisé quand la fin n’est pas connue', () => {
    expect(maintenanceStatus(event({ endAt: null }), now)).toBe('IMMOBILIZED');
  });

  it('Résolu puis Clos', () => {
    expect(maintenanceStatus(event({ state: MaintenanceState.Resolved }), now)).toBe('RESOLVED');
    expect(maintenanceStatus(event({ state: MaintenanceState.Closed }), now)).toBe('CLOSED');
  });
});

describe('types d’événements (MFC-03H §4)', () => {
  it('les interventions programmées ne peuvent pas empiéter sur une réservation', () => {
    expect(isScheduledType(MaintenanceType.Preventive)).toBe(true);
    expect(isScheduledType(MaintenanceType.ExceptionalCleaning)).toBe(true);
    expect(isScheduledType(MaintenanceType.Accident)).toBe(false);
  });

  it('seule l’administration impose une immobilisation administrative', () => {
    expect(isStaffOnlyType(MaintenanceType.AdministrativeImmobilisation)).toBe(true);
    expect(isStaffOnlyType(MaintenanceType.Breakdown)).toBe(false);
  });
});

describe('cycle de vie (MFC-03H §6 et §8)', () => {
  it('résout un événement ouvert', () => {
    expect(resolveEvent(event())).toEqual({ state: MaintenanceState.Resolved });
  });

  it('refuse de clôturer sans résolution', () => {
    expect(ruleCode(() => closeEvent(event(), { critical: false, byAdmin: false }))).toBe(
      'MAINTENANCE_NOT_RESOLVED',
    );
  });

  it('clôture un événement résolu', () => {
    expect(
      closeEvent(event({ state: MaintenanceState.Resolved }), { critical: false, byAdmin: false }),
    ).toEqual({ state: MaintenanceState.Closed });
  });

  it('réserve la clôture d’un événement critique à l’administration', () => {
    const resolved = event({ state: MaintenanceState.Resolved });
    expect(ruleCode(() => closeEvent(resolved, { critical: true, byAdmin: false }))).toBe(
      'MAINTENANCE_ADMIN_REQUIRED',
    );
    expect(closeEvent(resolved, { critical: true, byAdmin: true }).state).toBe('CLOSED');
  });

  it('interdit toute modification d’un événement clos', () => {
    const closed = event({ state: MaintenanceState.Closed });
    expect(ruleCode(() => resolveEvent(closed))).toBe('MAINTENANCE_CLOSED');
    expect(ruleCode(() => closeEvent(closed, { critical: false, byAdmin: true }))).toBe(
      'MAINTENANCE_CLOSED',
    );
    expect(ruleCode(() => extendEvent(closed, at('2026-11-01T00:00:00Z')))).toBe(
      'MAINTENANCE_CLOSED',
    );
  });

  it('prolonge une immobilisation', () => {
    expect(extendEvent(event(), at('2026-10-30T08:00:00Z'))).toEqual({
      endAt: at('2026-10-30T08:00:00Z'),
    });
    expect(extendEvent(event({ endAt: null }), at('2026-10-30T08:00:00Z')).endAt).toEqual(
      at('2026-10-30T08:00:00Z'),
    );
  });

  it('refuse une prolongation qui raccourcit ou finit avant le début', () => {
    expect(ruleCode(() => extendEvent(event(), at('2026-10-22T08:00:00Z')))).toBe(
      'MAINTENANCE_EXTENSION_INVALID',
    );
    expect(ruleCode(() => extendEvent(event({ endAt: null }), at('2026-10-18T08:00:00Z')))).toBe(
      'MAINTENANCE_EXTENSION_INVALID',
    );
  });
});
