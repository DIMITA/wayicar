import parsePhoneNumberFromString, { type CountryCode } from 'libphonenumber-js';

const AOF_COUNTRIES: CountryCode[] = ['SN', 'CI', 'BJ', 'TG', 'GH', 'BF', 'ML', 'NE'];

export type NormalizeResult =
  | { ok: true; e164: string; country: CountryCode }
  | { ok: false; reason: 'invalid' | 'outside_aof' };

export function normalizeAOFPhone(raw: string, defaultCountry?: CountryCode): NormalizeResult {
  if (!raw || typeof raw !== 'string') return { ok: false, reason: 'invalid' };
  const parsed = parsePhoneNumberFromString(raw, defaultCountry);
  if (!parsed || !parsed.isValid()) return { ok: false, reason: 'invalid' };
  if (!parsed.country || !AOF_COUNTRIES.includes(parsed.country)) {
    return { ok: false, reason: 'outside_aof' };
  }
  return { ok: true, e164: parsed.number, country: parsed.country };
}
