'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CarPoolWordmark } from './brand/CarPoolWordmark';
import { TabSwitcher } from './TabSwitcher';
import { switchLocale } from '@/lib/routes';
import type { Locale } from '@/i18n';

export function Navbar({ locale }: { locale: Locale }) {
  const t = useTranslations('nav');
  const pathname = usePathname() ?? `/${locale}`;

  // typedRoutes can't infer dynamically computed locale paths — cast is safe here
  const frHref = (locale === 'fr' ? pathname : switchLocale(pathname, locale, 'fr')) as never;
  const enHref = (locale === 'en' ? pathname : switchLocale(pathname, locale, 'en')) as never;

  return (
    <nav className="sticky top-0 z-40 bg-cp-paper/95 backdrop-blur-md border-b border-[var(--cp-line)]">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center gap-6">
        <Link href={`/${locale}`} aria-label="carPool home">
          <CarPoolWordmark size={26} />
        </Link>

        <div className="hidden md:flex">
          <TabSwitcher locale={locale} />
        </div>

        <div className="ml-auto flex items-center gap-3">
          <div role="group" aria-label="Language" className="flex bg-cp-cream-2 rounded-full p-0.5 text-xs font-semibold">
            <Link
              href={frHref}
              aria-current={locale === 'fr' ? 'true' : undefined}
              className={`px-3 py-1.5 rounded-full ${
                locale === 'fr' ? 'bg-cp-cocoa text-cp-cream' : 'text-cp-cocoa-3 hover:text-cp-cocoa'
              }`}
            >
              FR
            </Link>
            <Link
              href={enHref}
              aria-current={locale === 'en' ? 'true' : undefined}
              className={`px-3 py-1.5 rounded-full ${
                locale === 'en' ? 'bg-cp-cocoa text-cp-cream' : 'text-cp-cocoa-3 hover:text-cp-cocoa'
              }`}
            >
              EN
            </Link>
          </div>

          <a href="#waitlist" className="rounded-full px-4 py-2 bg-cp-cocoa text-cp-cream text-sm font-semibold hover:bg-cp-cocoa-2">
            {t('cta')}
          </a>
        </div>
      </div>
    </nav>
  );
}
