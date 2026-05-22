'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { personaPath, detectPersona } from '@/lib/routes';
import type { Locale } from '@/i18n';

export function TabSwitcher({ locale }: { locale: Locale }) {
  const pathname = usePathname() ?? `/${locale}`;
  const t = useTranslations('nav');
  const active = detectPersona(pathname, locale);

  return (
    <div role="tablist" aria-label="Persona" className="inline-flex bg-cp-cream-2 rounded-full p-1 text-sm font-semibold">
      <Link
        href={personaPath(locale, 'host')}
        aria-current={active === 'host' ? 'page' : undefined}
        className={[
          'px-4 py-1.5 rounded-full transition-all',
          active === 'host' ? 'bg-cp-cocoa text-cp-cream' : 'text-cp-cocoa-3 hover:text-cp-cocoa',
        ].join(' ')}
      >
        {t('switchToHost')}
      </Link>
      <Link
        href={personaPath(locale, 'guest')}
        aria-current={active === 'guest' ? 'page' : undefined}
        className={[
          'px-4 py-1.5 rounded-full transition-all',
          active === 'guest' ? 'bg-cp-cocoa text-cp-cream' : 'text-cp-cocoa-3 hover:text-cp-cocoa',
        ].join(' ')}
      >
        {t('switchToGuest')}
      </Link>
    </div>
  );
}
