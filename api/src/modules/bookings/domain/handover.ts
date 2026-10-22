import { BookingRuleError } from './booking-rule-error';

/**
 * Relevés de la remise ou de la restitution, repris de l'état des lieux validé par les deux
 * parties (MFC-08A, MFC-08B). Photos, dommages et signatures restent dans MFC-08.
 */
export interface HandoverReadings {
  mileageKm: number;
  fuelLevelPercent: number;
  notes: Partial<Record<'RENTER' | 'OWNER', string>>;
  inspectionId: string;
  recordedAt: Date;
}

export function assertMileageConsistent(checkInKm: number, checkOutKm: number): void {
  if (checkOutKm < checkInKm) {
    throw new BookingRuleError('MILEAGE_INCONSISTENT', { checkInKm, checkOutKm });
  }
}

/** Kilomètres au-delà du forfait (MFC-03E). Les frais du retour sont établis par MFC-08D. */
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
