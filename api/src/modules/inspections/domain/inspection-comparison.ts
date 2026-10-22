import { FuelLevel, InspectionZone, quartersOf } from './inspection-checklist';
import { fuelFee, lateReturnFee, mileageFee, ReturnFee, totalOf } from './return-fees';

const MINUTE_MS = 60_000;

/** Ce qu'un état des lieux validé apporte à la comparaison. */
export interface InspectionSnapshot {
  mileageKm: number;
  fuelLevel: FuelLevel;
  photographedZones: readonly InspectionZone[];
  accessories: readonly string[];
  /** Validation de l'état des lieux ; au retour, heure de restitution retenue (D-054). */
  signedAt: Date;
}

export interface ComparisonSettings {
  mileageToleranceKm: number;
  fuelToleranceQuarters: number;
  fuelFeePerQuarter: number;
  lateReturnGraceMinutes: number;
  lateReturnHourlyPercent: number;
}

export interface ComparisonInput {
  checkIn: InspectionSnapshot;
  checkOut: InspectionSnapshot;
  requiredZones: readonly InspectionZone[];
  /** Dommages déclarés au retour, absents du départ. */
  newDamageIds: readonly string[];
  booking: {
    endAt: Date;
    includedKm: number | null;
    extraKmPrice: number | null;
    dailyRate: number;
  };
  settings: ComparisonSettings;
}

export type ComparedElement =
  'MILEAGE' | 'FUEL' | 'PHOTOS' | 'ACCESSORIES' | 'DAMAGES' | 'RETURN_TIME';

export interface ComparisonItem {
  element: ComparedElement;
  checkIn: number | string | null;
  checkOut: number | string | null;
  /** Kilomètres parcourus, quarts manquants, photos manquantes, minutes de retard… */
  delta: number;
  significant: boolean;
  missing?: string[];
}

export type ComparisonStatus = 'NO_DISCREPANCY' | 'DISCREPANCY_DETECTED';

export interface ComparisonReport {
  status: ComparisonStatus;
  items: ComparisonItem[];
  fees: ReturnFee[];
  totalFees: number;
}

/**
 * Comparaison des états de départ et de retour (MFC-08D §3-6). Seuls les écarts au-delà des seuils
 * configurables sont significatifs ; la comparaison des photos par IA est en phase 2.
 */
export function compareInspections(input: ComparisonInput): ComparisonReport {
  const { checkIn, checkOut, settings, booking } = input;
  const overrun = mileageFee({
    checkInKm: checkIn.mileageKm,
    checkOutKm: checkOut.mileageKm,
    includedKm: booking.includedKm,
    extraKmPrice: booking.extraKmPrice,
  });
  const mileage = overrun && overrun.quantity > settings.mileageToleranceKm ? overrun : null;
  const missingQuarters = quartersOf(checkIn.fuelLevel) - quartersOf(checkOut.fuelLevel);
  const fuel =
    missingQuarters > settings.fuelToleranceQuarters
      ? fuelFee({
          checkIn: checkIn.fuelLevel,
          checkOut: checkOut.fuelLevel,
          feePerQuarter: settings.fuelFeePerQuarter,
        })
      : null;
  const late = lateReturnFee({
    endAt: booking.endAt,
    returnedAt: checkOut.signedAt,
    graceMinutes: settings.lateReturnGraceMinutes,
    dailyRate: booking.dailyRate,
    hourlyPercent: settings.lateReturnHourlyPercent,
  });
  const fees = [mileage, fuel, late].filter((fee): fee is ReturnFee => fee !== null);
  const items = [
    {
      element: 'MILEAGE' as const,
      checkIn: checkIn.mileageKm,
      checkOut: checkOut.mileageKm,
      delta: checkOut.mileageKm - checkIn.mileageKm,
      significant: mileage !== null,
    },
    {
      element: 'FUEL' as const,
      checkIn: checkIn.fuelLevel,
      checkOut: checkOut.fuelLevel,
      delta: Math.max(0, missingQuarters),
      significant: fuel !== null,
    },
    photosItem(input),
    accessoriesItem(checkIn.accessories, checkOut.accessories),
    {
      element: 'DAMAGES' as const,
      checkIn: 0,
      checkOut: input.newDamageIds.length,
      delta: input.newDamageIds.length,
      significant: input.newDamageIds.length > 0,
    },
    {
      element: 'RETURN_TIME' as const,
      checkIn: null,
      checkOut: null,
      delta: Math.max(
        0,
        Math.floor((checkOut.signedAt.getTime() - booking.endAt.getTime()) / MINUTE_MS),
      ),
      significant: late !== null,
    },
  ];
  return {
    status: items.some((item) => item.significant) ? 'DISCREPANCY_DETECTED' : 'NO_DISCREPANCY',
    items,
    fees,
    totalFees: totalOf(fees),
  };
}

function photosItem({ checkIn, checkOut, requiredZones }: ComparisonInput): ComparisonItem {
  const covered = (zones: readonly InspectionZone[]) =>
    requiredZones.filter((zone) => zones.includes(zone)).length;
  const before = covered(checkIn.photographedZones);
  const after = covered(checkOut.photographedZones);
  return {
    element: 'PHOTOS',
    checkIn: before,
    checkOut: after,
    delta: Math.max(0, before - after),
    significant: after < requiredZones.length,
  };
}

function accessoriesItem(before: readonly string[], after: readonly string[]): ComparisonItem {
  const missing = before.filter((code) => !after.includes(code));
  return {
    element: 'ACCESSORIES',
    checkIn: before.length,
    checkOut: after.length,
    delta: missing.length,
    significant: missing.length > 0,
    missing,
  };
}
