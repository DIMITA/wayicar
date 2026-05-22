import type { Locale } from '@/i18n';
import { personaSlugs } from '@/i18n';

export type Persona = 'host' | 'guest';

export function personaPath(locale: Locale, persona: Persona): string {
  const slug = personaSlugs[locale][persona];
  return slug ? `/${locale}/${slug}` : `/${locale}`;
}

export function detectPersona(pathname: string, locale: Locale): Persona {
  const guestSlug = personaSlugs[locale].guest;
  return pathname.endsWith(`/${guestSlug}`) || pathname.endsWith(`/${guestSlug}/`) ? 'guest' : 'host';
}

export function switchLocale(currentPath: string, currentLocale: Locale, newLocale: Locale): string {
  const persona = detectPersona(currentPath, currentLocale);
  return personaPath(newLocale, persona);
}
