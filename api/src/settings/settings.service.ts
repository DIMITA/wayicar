import { Injectable } from '@nestjs/common';

export const DEFAULT_SETTINGS = {
  'auth.allowedPhoneCountries': ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG'] as string[],
  'auth.passwordMinLength': 10,
  'auth.maxLoginFailures': 5,
  'auth.lockMinutes': 15,
  'auth.accessTokenMinutes': 15,
  'auth.refreshTokenDays': 30,
  'auth.registrationTokenMinutes': 30,
  'otp.ttlMinutes': 10,
  'otp.maxAttempts': 5,
  'otp.resendCooldownSeconds': 60,
  'otp.maxPerHourPerDestination': 5,
  'profile.photoMaxBytes': 5 * 1024 * 1024,
  'terms.currentVersion': '2026-10',
};

export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;

/**
 * Point d'accès unique aux paramètres configurables (MFC-16).
 * L'implémentation par défaut lit des constantes ; elle sera remplacée par une version administrable.
 */
export abstract class SettingsService {
  abstract get<K extends SettingKey>(key: K): Settings[K];
}

@Injectable()
export class DefaultSettingsService extends SettingsService {
  get<K extends SettingKey>(key: K): Settings[K] {
    return DEFAULT_SETTINGS[key];
  }
}
