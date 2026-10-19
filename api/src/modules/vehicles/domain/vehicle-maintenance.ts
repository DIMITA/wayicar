import { VehicleRuleError } from './vehicle-rule-error';

/** MFC-03H §4. */
export enum MaintenanceType {
  Preventive = 'PREVENTIVE_MAINTENANCE',
  Corrective = 'CORRECTIVE_MAINTENANCE',
  Breakdown = 'BREAKDOWN',
  Accident = 'ACCIDENT',
  AdministrativeImmobilisation = 'ADMINISTRATIVE_IMMOBILISATION',
  ExceptionalCleaning = 'EXCEPTIONAL_CLEANING',
  ManufacturerRecall = 'MANUFACTURER_RECALL',
}

/** État stocké ; le statut affiché en dérive selon l'heure (MFC-03H §7). */
export enum MaintenanceState {
  Open = 'OPEN',
  Resolved = 'RESOLVED',
  Closed = 'CLOSED',
}

export type MaintenanceStatus = 'PLANNED' | 'IN_PROGRESS' | 'IMMOBILIZED' | 'RESOLVED' | 'CLOSED';

export interface MaintenanceEvent {
  type: MaintenanceType;
  state: MaintenanceState;
  startAt: Date;
  /** null : immobilisation sans fin connue. */
  endAt: Date | null;
}

export function maintenanceStatus(event: MaintenanceEvent, now: Date): MaintenanceStatus {
  if (event.state === MaintenanceState.Closed) return 'CLOSED';
  if (event.state === MaintenanceState.Resolved) return 'RESOLVED';
  if (event.startAt > now) return 'PLANNED';
  return event.endAt ? 'IN_PROGRESS' : 'IMMOBILIZED';
}

/**
 * Interventions programmées : le propriétaire choisit la date, elles ne peuvent donc pas empiéter
 * sur une réservation. Les incidents (panne, accident…) s'imposent et signalent les réservations touchées.
 */
export function isScheduledType(type: MaintenanceType): boolean {
  return type === MaintenanceType.Preventive || type === MaintenanceType.ExceptionalCleaning;
}

/** « Forcer une immobilisation » : administrateur uniquement (MFC-03H §9). */
export function isStaffOnlyType(type: MaintenanceType): boolean {
  return type === MaintenanceType.AdministrativeImmobilisation;
}

function assertNotClosed(event: MaintenanceEvent): void {
  if (event.state === MaintenanceState.Closed) throw new VehicleRuleError('MAINTENANCE_CLOSED');
}

export function resolveEvent(event: MaintenanceEvent): Pick<MaintenanceEvent, 'state'> {
  assertNotClosed(event);
  if (event.state !== MaintenanceState.Open) {
    throw new VehicleRuleError('MAINTENANCE_ALREADY_RESOLVED');
  }
  return { state: MaintenanceState.Resolved };
}

/** Le véhicule redevient réservable à la clôture ; un événement critique exige l'administration. */
export function closeEvent(
  event: MaintenanceEvent,
  context: { critical: boolean; byAdmin: boolean },
): Pick<MaintenanceEvent, 'state'> {
  assertNotClosed(event);
  if (event.state !== MaintenanceState.Resolved) {
    throw new VehicleRuleError('MAINTENANCE_NOT_RESOLVED');
  }
  if (context.critical && !context.byAdmin) {
    throw new VehicleRuleError('MAINTENANCE_ADMIN_REQUIRED');
  }
  return { state: MaintenanceState.Closed };
}

export function extendEvent(event: MaintenanceEvent, endAt: Date): Pick<MaintenanceEvent, 'endAt'> {
  assertNotClosed(event);
  const shortens = event.endAt !== null && endAt <= event.endAt;
  if (shortens || endAt <= event.startAt) {
    throw new VehicleRuleError('MAINTENANCE_EXTENSION_INVALID');
  }
  return { endAt };
}
