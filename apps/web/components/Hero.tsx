import { useTranslations } from 'next-intl';
import type { Persona } from '@/lib/routes';
import { CarIllustration } from './brand/CarIllustration';
import { PatternBar } from './brand/PatternBar';
import { colors } from '@carpool/design-tokens';

export function Hero({ persona }: { persona: Persona }) {
  const t = useTranslations('hero');
  const accent = persona === 'host' ? colors.terra : colors.sage;

  return (
    <section className="relative overflow-hidden">
      <PatternBar kind="chevron" color={accent} height={12} />
      <div className="max-w-6xl mx-auto px-6 py-16 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <h1 className="font-display font-semibold text-cp-cocoa text-4xl md:text-6xl leading-[1.05] tracking-tight">
            {t(`${persona}.title`)}
          </h1>
          <p className="mt-5 text-cp-cocoa-3 text-lg max-w-prose leading-relaxed">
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
        <div className="hidden md:block">
          <CarIllustration variant={persona === 'host' ? 'sedan' : 'hatch'} color={accent} />
          <CarIllustration variant={persona === 'host' ? 'suv' : 'mini'} color={colors.ochre} className="mt-4" />
        </div>
      </div>
    </section>
  );
}
