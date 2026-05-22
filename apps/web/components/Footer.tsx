import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CarPoolMark } from './brand/CarPoolWordmark';
import { PatternBar } from './brand/PatternBar';
import { colors } from '@carpool/design-tokens';
import type { Locale } from '@/i18n';
import { switchLocale } from '@/lib/routes';

export function Footer({ locale, pathname }: { locale: Locale; pathname: string }) {
  const t = useTranslations('footer');
  return (
    <footer className="bg-cp-cocoa text-cp-cream mt-20">
      <PatternBar kind="tri" color={colors.terra} height={20} />
      <div className="max-w-6xl mx-auto px-6 py-12 grid md:grid-cols-3 gap-8">
        <div className="flex items-center gap-3">
          <CarPoolMark size={28} dark />
          <span className="font-display text-2xl font-bold tracking-tight">
            car<span style={{ color: colors.terra }}>Pool</span>
          </span>
        </div>
        <div className="text-sm space-y-2 opacity-90">
          <p className="font-mono uppercase tracking-wider text-xs opacity-70">{t('tagline')}</p>
          <ul className="space-y-1">
            <li><a href="#" className="hover:underline">{t('links.terms')}</a></li>
            <li><a href="#" className="hover:underline">{t('links.privacy')}</a></li>
            <li><a href="#" className="hover:underline">{t('links.contact')}</a></li>
          </ul>
        </div>
        <div className="flex md:justify-end items-start">
          <div className="flex bg-cp-cocoa-2 rounded-full p-0.5 text-xs font-semibold">
            {(['fr', 'en'] as const).map((l) => {
              // typedRoutes can't infer dynamically computed locale paths — cast is safe here
              const href = (l === locale ? pathname : switchLocale(pathname, locale, l)) as never;
              return (
                <Link
                  key={l}
                  href={href}
                  className={`px-3 py-1.5 rounded-full ${
                    l === locale ? 'bg-cp-cream text-cp-cocoa' : 'text-cp-cream opacity-80'
                  }`}
                >
                  {l.toUpperCase()}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
}
