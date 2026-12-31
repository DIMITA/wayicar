import { VehicleRuleError } from '../../vehicles/domain/vehicle-rule-error';

/** Finalités autorisées (WF-38 : « Accès journalisé et limité »). */
export enum PositionPurpose {
  NotRented = 'NOT_RENTED',
  LateReturn = 'LATE_RETURN',
  StaffIncident = 'STAFF_INCIDENT',
}

export interface TrackedRental {
  endAt: Date;
  consentAt: Date | null;
}

/** Pourquoi la position peut être lue maintenant, ou une erreur si elle ne peut pas l'être. */
export function positionPurpose(input: {
  staff: boolean;
  /** Location en cours, remise faite. */
  rental: TrackedRental | null;
  now: Date;
}): PositionPurpose {
  const { staff, rental, now } = input;
  if (!rental) return staff ? PositionPurpose.StaffIncident : PositionPurpose.NotRented;
  if (!staff && now <= rental.endAt) throw new VehicleRuleError('TRACKER_RENTAL_IN_PROGRESS');
  if (!rental.consentAt) throw new VehicleRuleError('TRACKER_CONSENT_MISSING');
  return staff ? PositionPurpose.StaffIncident : PositionPurpose.LateReturn;
}
