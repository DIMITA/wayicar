import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export function normalizePhone(raw: string, allowedCountries: readonly string[]): string | null {
  if (!raw.trim().startsWith('+')) return null;
  const parsed = parsePhoneNumberFromString(raw);
  if (!parsed?.isValid() || !parsed.country) return null;
  if (!allowedCountries.includes(parsed.country)) return null;
  return parsed.number;
}
