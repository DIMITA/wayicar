import { BookingRuleError } from './booking-rule-error';
import { BookingParty } from './booking-status';

/** Relevés du check-in et du check-out (MFC-05E §4). Photos détaillées : MFC-08. */
export interface Readings {
  mileageKm: number;
  fuelLevelPercent: number;
  notes?: string | null;
  damageReported?: boolean;
}

export type HandoverParty = BookingParty.Renter | BookingParty.Owner;

/**
 * Remise ou restitution : une partie propose des relevés, l'autre les valide en saisissant les
 * mêmes (MFC-05E §5, WF-17). Des relevés différents deviennent la nouvelle proposition.
 */
export interface HandoverState {
  mileageKm: number;
  fuelLevelPercent: number;
  proposedBy: HandoverParty;
  confirmedBy: HandoverParty[];
  notes: Partial<Record<HandoverParty, string>>;
  damageReportedBy: HandoverParty[];
  updatedAt: Date;
}

function assertReadings(readings: Readings): void {
  const valid =
    Number.isInteger(readings.mileageKm) &&
    readings.mileageKm >= 0 &&
    Number.isInteger(readings.fuelLevelPercent) &&
    readings.fuelLevelPercent >= 0 &&
    readings.fuelLevelPercent <= 100;
  if (!valid) throw new BookingRuleError('HANDOVER_READINGS_INVALID');
}

const sameReadings = (state: HandoverState, readings: Readings) =>
  state.mileageKm === readings.mileageKm && state.fuelLevelPercent === readings.fuelLevelPercent;

const withParty = (parties: HandoverParty[], party: HandoverParty) =>
  parties.includes(party) ? parties : [...parties, party];

export function submitReadings(
  state: HandoverState | null,
  party: HandoverParty,
  readings: Readings,
  at: Date,
): { state: HandoverState; complete: boolean } {
  assertReadings(readings);
  const confirming = state !== null && sameReadings(state, readings);
  const previousNotes = confirming ? state.notes : {};
  const previousDamage = confirming ? state.damageReportedBy : [];
  const notes = readings.notes ? { ...previousNotes, [party]: readings.notes } : previousNotes;
  const next: HandoverState = {
    mileageKm: readings.mileageKm,
    fuelLevelPercent: readings.fuelLevelPercent,
    proposedBy: confirming ? state.proposedBy : party,
    confirmedBy: confirming ? withParty(state.confirmedBy, party) : [party],
    notes,
    damageReportedBy: readings.damageReported ? withParty(previousDamage, party) : previousDamage,
    updatedAt: at,
  };
  return { state: next, complete: next.confirmedBy.length === 2 };
}

export function assertMileageConsistent(checkInKm: number, checkOutKm: number): void {
  if (checkOutKm < checkInKm) {
    throw new BookingRuleError('MILEAGE_INCONSISTENT', { checkInKm, checkOutKm });
  }
}

/** Kilomètres au-delà du forfait (MFC-03E). Montant indicatif : l'encaissement relève de MFC-06/08. */
export function extraKmCharge(input: {
  checkInKm: number;
  checkOutKm: number;
  includedKm: number | null;
  extraKmPrice: number | null;
}): { drivenKm: number; extraKm: number; amount: number } {
  const drivenKm = input.checkOutKm - input.checkInKm;
  const extraKm = input.includedKm === null ? 0 : Math.max(0, drivenKm - input.includedKm);
  return { drivenKm, extraKm, amount: extraKm * (input.extraKmPrice ?? 0) };
}
