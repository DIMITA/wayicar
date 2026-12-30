import { Settings } from './settings.service';

/** Réglages numériques modifiables par l'administration avant le module MFC-16 complet (D-094). */
export const ADMINISTRABLE_SETTINGS = {
  'payments.commissionPercent': {
    label: 'Commission prélevée sur la part du propriétaire',
    unit: '%',
    min: 0,
    max: 100,
  },
  'payments.payoutDelayHours': {
    label: 'Délai de versement au propriétaire après le retour du véhicule',
    unit: 'h',
    min: 0,
    max: 720,
  },
} as const satisfies Partial<
  Record<keyof Settings, { label: string; unit: string; min: number; max: number }>
>;

export type AdministrableKey = keyof typeof ADMINISTRABLE_SETTINGS;

export const ADMINISTRABLE_KEYS = Object.keys(ADMINISTRABLE_SETTINGS) as AdministrableKey[];

export const isAdministrable = (key: string): key is AdministrableKey =>
  Object.hasOwn(ADMINISTRABLE_SETTINGS, key);

/** null si la valeur est acceptable, sinon la règle à afficher. */
export function settingValueError(key: AdministrableKey, value: unknown): string | null {
  const { min, max } = ADMINISTRABLE_SETTINGS[key];
  const valid = Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
  return valid ? null : `Saisissez un nombre entier entre ${min} et ${max}.`;
}
