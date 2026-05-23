import { useTranslations } from 'next-intl';
import type { Persona } from '@/lib/routes';
import { PatternBar } from './brand/PatternBar';
import { colors } from '@carpool/design-tokens';
import { heroSlides } from '@/lib/hero-slides';
import { HeroCarousel } from './HeroCarousel';
import type { Locale } from '@/i18n';

export function Hero({ persona, locale }: { persona: Persona; locale: Locale }) {
  const t = useTranslations('hero');
  const accent = persona === 'host' ? colors.terra : colors.sage;
  const slides = heroSlides[persona];

  return (
    <>
      <section className="relative h-[480px] md:h-[560px] overflow-hidden">
        <HeroCarousel slides={slides} locale={locale} />
        <div
          aria-hidden="true"
          data-overlay="gradient"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(36,23,18,0.70) 0%, rgba(36,23,18,0.40) 60%, transparent 100%)',
          }}
        />
        <div className="absolute inset-0 flex items-center pointer-events-none">
          <div className="max-w-6xl mx-auto px-6 w-full">
            <div className="text-white max-w-[36rem] pointer-events-auto">
              <h1 className="font-display font-semibold text-4xl md:text-6xl leading-[1.05] tracking-tight">
                {t(`${persona}.title`)}
              </h1>
              <p className="mt-5 text-white/90 text-lg leading-relaxed">
                {t(`${persona}.subtitle`)}
              </p>
              <a
                href="#waitlist"
                className="mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3 text-base font-semibold"
                style={{ background: accent, color: '#fff' }}
              >
                {t(`${persona}.cta`)}
              </a>
            </div>
          </div>
        </div>
      </section>
      <PatternBar kind="chevron" color={accent} height={12} />
    </>
  );
}
