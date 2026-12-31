export enum Energy {
  Petrol = 'PETROL',
  Diesel = 'DIESEL',
  Hybrid = 'HYBRID',
  Electric = 'ELECTRIC',
  Lpg = 'LPG',
}

export enum Transmission {
  Manual = 'MANUAL',
  Automatic = 'AUTOMATIC',
}

/** Informations de la fiche (MFC-03A §4, MFC-03F §4, MFC-03E). Montants en XOF entiers. */
export interface VehicleDetails {
  brand: string | null;
  model: string | null;
  version: string | null;
  year: number | null;
  plateNumber: string | null;
  vin: string | null;
  mileageKm: number | null;
  energy: Energy | null;
  transmission: Transmission | null;
  seats: number | null;
  doors: number | null;
  color: string | null;
  category: string | null;
  powerHp: number | null;
  trunkLitres: number | null;
  evRangeKm: number | null;
  evPlugType: string | null;
  evChargingKw: number | null;
  description: string | null;
  countryCode: string | null;
  city: string | null;
  locationLabel: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  dailyPrice: number | null;
  /** Caution obligatoire à la publication ; 0 : pas encore renseignée. */
  depositAmount: number;
  /** HH:MM, heure locale du véhicule. */
  handoverStartTime: string | null;
  handoverEndTime: string | null;
  minRentalDays: number;
  maxRentalDays: number | null;
  includedKmPerDay: number | null;
  extraKmPrice: number | null;
}

export interface CompletenessPolicy {
  vinRequired: boolean;
  descriptionMinLength: number;
}

const REQUIRED: (keyof VehicleDetails)[] = [
  'brand',
  'model',
  'year',
  'plateNumber',
  'mileageKm',
  'energy',
  'transmission',
  'seats',
  'doors',
  'color',
  'category',
  'countryCode',
  'city',
  'locationLabel',
  'address',
];

export function normalizePlate(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function normalizeVin(raw: string): string {
  return raw.toUpperCase().replace(/\s/g, '');
}

/** ISO 3779 : 17 caractères, sans I, O ni Q. */
export function isValidVin(vin: string): boolean {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin);
}

const blank = (value: unknown) => value === null || value === undefined || value === '';

export function missingFields(details: VehicleDetails, policy: CompletenessPolicy): string[] {
  const missing: string[] = REQUIRED.filter((field) => blank(details[field]));
  if (policy.vinRequired && blank(details.vin)) missing.push('vin');
  if ((details.description?.trim().length ?? 0) < policy.descriptionMinLength) {
    missing.push('description');
  }
  if (details.latitude === null || details.longitude === null) missing.push('location');
  if (details.dailyPrice === null) missing.push('dailyPrice');
  if (!details.depositAmount) missing.push('depositAmount');
  return missing;
}

export type TechnicalIssue =
  | 'YEAR_IN_FUTURE'
  | 'EV_FIELDS_ON_THERMAL'
  | 'HANDOVER_HOURS_INVALID'
  | 'RENTAL_DURATION_INVALID'
  | 'EXTRA_KM_PRICE_REQUIRED';

export function technicalIssues(details: VehicleDetails, now: Date): TechnicalIssue[] {
  const issues: TechnicalIssue[] = [];
  if (details.year !== null && details.year > now.getUTCFullYear() + 1) {
    issues.push('YEAR_IN_FUTURE');
  }
  const electrified = details.energy === Energy.Electric || details.energy === Energy.Hybrid;
  const hasEvFields = [details.evRangeKm, details.evPlugType, details.evChargingKw].some(
    (value) => !blank(value),
  );
  if (hasEvFields && !electrified) issues.push('EV_FIELDS_ON_THERMAL');
  const { handoverStartTime: start, handoverEndTime: end } = details;
  if (start && end && start >= end) issues.push('HANDOVER_HOURS_INVALID');
  if (details.maxRentalDays !== null && details.maxRentalDays < details.minRentalDays) {
    issues.push('RENTAL_DURATION_INVALID');
  }
  if (details.includedKmPerDay !== null && details.extraKmPrice === null) {
    issues.push('EXTRA_KM_PRICE_REQUIRED');
  }
  return issues;
}

export type FieldChanges = Record<string, { from: unknown; to: unknown }>;

export function changedFields<T extends object>(before: T, after: T): FieldChanges {
  const changes: FieldChanges = {};
  for (const key of Object.keys(after) as (keyof T & string)[]) {
    const from = before[key];
    const to = after[key];
    if (JSON.stringify(from) !== JSON.stringify(to)) changes[key] = { from, to };
  }
  return changes;
}

/** Fuseaux de l'UEMOA, sans heure d'été : les dates locales de location en dépendent. */
const TIMEZONES: Record<string, string> = {
  BJ: 'Africa/Porto-Novo',
  BF: 'Africa/Ouagadougou',
  CI: 'Africa/Abidjan',
  GW: 'Africa/Bissau',
  ML: 'Africa/Bamako',
  NE: 'Africa/Niamey',
  SN: 'Africa/Dakar',
  TG: 'Africa/Lome',
};

export function timezoneOf(countryCode: string | null, fallback = 'UTC'): string {
  return (countryCode && TIMEZONES[countryCode]) || fallback;
}

const PHONE = /(?:\+?\d[\s.-]?){8,}/;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const LINK = /\b(?:https?:\/\/|www\.)\S+/i;

/** Coordonnées dans la description : contournement de la plateforme, signalé au modérateur. */
export function containsContactDetails(text: string | null): boolean {
  if (!text) return false;
  return [PHONE, EMAIL, LINK].some((pattern) => pattern.test(text));
}
