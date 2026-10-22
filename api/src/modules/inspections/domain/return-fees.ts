import { FuelLevel, quartersOf } from './inspection-checklist';

const MINUTE_MS = 60_000;
const HOUR_MINUTES = 60;
const DAY_HOURS = 24;

interface FeeBase {
  quantity: number;
  unitAmount: number;
  amount: number;
}

export interface MileageFee extends FeeBase {
  kind: 'EXTRA_MILEAGE';
  drivenKm: number;
}

export interface FuelFee extends FeeBase {
  kind: 'FUEL';
}

export interface LateReturnFee extends FeeBase {
  kind: 'LATE_RETURN';
  lateMinutes: number;
}

export type ReturnFee = MileageFee | FuelFee | LateReturnFee;

/** Kilomètres au-delà du forfait figé à la réservation (MFC-03E, MFC-08D §3). */
export function mileageFee(input: {
  checkInKm: number;
  checkOutKm: number;
  includedKm: number | null;
  extraKmPrice: number | null;
}): MileageFee | null {
  const drivenKm = input.checkOutKm - input.checkInKm;
  if (input.includedKm === null || drivenKm <= input.includedKm) return null;
  const quantity = drivenKm - input.includedKm;
  const unitAmount = input.extraKmPrice ?? 0;
  return { kind: 'EXTRA_MILEAGE', quantity, unitAmount, amount: quantity * unitAmount, drivenKm };
}

/** Quarts de réservoir manquants au retour (D-053). */
export function fuelFee(input: {
  checkIn: FuelLevel;
  checkOut: FuelLevel;
  feePerQuarter: number;
}): FuelFee | null {
  const quantity = quartersOf(input.checkIn) - quartersOf(input.checkOut);
  if (quantity <= 0) return null;
  return {
    kind: 'FUEL',
    quantity,
    unitAmount: input.feePerQuarter,
    amount: quantity * input.feePerQuarter,
  };
}

/**
 * Retard au-delà de la tolérance (D-054) : chaque heure entamée depuis l'heure prévue, plafonnée à
 * un prix journalier par tranche de 24 h.
 */
export function lateReturnFee(input: {
  endAt: Date;
  returnedAt: Date;
  graceMinutes: number;
  dailyRate: number;
  hourlyPercent: number;
}): LateReturnFee | null {
  const lateMinutes = Math.floor((input.returnedAt.getTime() - input.endAt.getTime()) / MINUTE_MS);
  if (lateMinutes <= input.graceMinutes) return null;
  const hours = Math.ceil(lateMinutes / HOUR_MINUTES);
  const unitAmount = Math.round((input.dailyRate * input.hourlyPercent) / 100);
  const fullDays = Math.floor(hours / DAY_HOURS);
  const remainder = Math.min((hours % DAY_HOURS) * unitAmount, input.dailyRate);
  return {
    kind: 'LATE_RETURN',
    quantity: hours,
    unitAmount,
    amount: fullDays * input.dailyRate + remainder,
    lateMinutes,
  };
}

export function averageDailyRate(quote: { baseAmount: number; days: number }): number {
  return quote.days > 0 ? Math.round(quote.baseAmount / quote.days) : 0;
}

export const totalOf = (lines: readonly { amount: number }[]): number =>
  lines.reduce((sum, line) => sum + line.amount, 0);

/** Retenue plafonnée à la caution ; le reste dû est signalé au support (D-055). */
export function depositSplit(input: { depositAmount: number; totalFees: number }): {
  retained: number;
  refunded: number;
  outstanding: number;
} {
  const retained = Math.min(input.depositAmount, input.totalFees);
  return {
    retained,
    refunded: input.depositAmount - retained,
    outstanding: input.totalFees - retained,
  };
}
