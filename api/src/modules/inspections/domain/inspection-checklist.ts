import { InspectionRuleError } from './inspection-rule-error';

/** Zones du parcours guidé (écran 17), dans l'ordre de la prise de vue. OTHER : photo libre. */
export enum InspectionZone {
  Front = 'FRONT',
  Rear = 'REAR',
  Left = 'LEFT',
  Right = 'RIGHT',
  FrontRight = 'FRONT_RIGHT',
  RearLeft = 'REAR_LEFT',
  Interior = 'INTERIOR',
  Dashboard = 'DASHBOARD',
  Trunk = 'TRUNK',
  Wheels = 'WHEELS',
  Other = 'OTHER',
}

export const ZONE_ORDER: readonly InspectionZone[] = Object.values(InspectionZone);

/** Niveau de carburant ou de batterie, par quart (écran 17 : ¼, ½, ¾, Plein). */
export enum FuelLevel {
  Empty = 'EMPTY',
  Quarter = 'QUARTER',
  Half = 'HALF',
  ThreeQuarters = 'THREE_QUARTERS',
  Full = 'FULL',
}

const QUARTERS: Record<FuelLevel, number> = {
  [FuelLevel.Empty]: 0,
  [FuelLevel.Quarter]: 1,
  [FuelLevel.Half]: 2,
  [FuelLevel.ThreeQuarters]: 3,
  [FuelLevel.Full]: 4,
};

export const quartersOf = (level: FuelLevel): number => QUARTERS[level];

/** Pourcentage transmis aux relevés de MFC-05E. */
export const fuelPercentOf = (level: FuelLevel): number => QUARTERS[level] * 25;

const MAX_MILEAGE_KM = 2_000_000;

export function assertMileage(km: number): void {
  if (!Number.isInteger(km) || km < 0 || km > MAX_MILEAGE_KM) {
    throw new InspectionRuleError('INSPECTION_MILEAGE_INVALID', { max: MAX_MILEAGE_KM });
  }
}

export function assertFuelLevel(level: string): asserts level is FuelLevel {
  if (!(level in QUARTERS)) throw new InspectionRuleError('INSPECTION_FUEL_LEVEL_INVALID');
}

export type MissingItem = `PHOTO_${InspectionZone}` | 'MILEAGE' | 'FUEL_LEVEL';

/** Éléments obligatoires absents (MFC-08A §6, MFC-08C §6 « avant validation »). */
export function missingItems(input: {
  requiredZones: readonly InspectionZone[];
  photographedZones: readonly InspectionZone[];
  mileageKm: number | null;
  fuelLevel: FuelLevel | null;
}): MissingItem[] {
  const photographed = new Set(input.photographedZones);
  const photos = ZONE_ORDER.filter(
    (zone) => input.requiredZones.includes(zone) && !photographed.has(zone),
  ).map((zone): MissingItem => `PHOTO_${zone}`);
  return [
    ...photos,
    ...(input.mileageKm === null ? (['MILEAGE'] as const) : []),
    ...(input.fuelLevel === null ? (['FUEL_LEVEL'] as const) : []),
  ];
}
