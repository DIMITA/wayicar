import { useTranslations } from 'next-intl';
import { PatternBar } from '../brand/PatternBar';
import { colors } from '@carpool/design-tokens';

export function Pricing() {
  const t = useTranslations('pricing');

  return (
    <section
      aria-labelledby="pricing-heading"
      className="bg-cp-cream py-20"
    >
      <div className="max-w-2xl mx-auto px-6 text-center">
        <h2
          id="pricing-heading"
          className="font-display text-3xl md:text-4xl font-semibold leading-tight tracking-tight text-cp-cocoa"
        >
          {t('heading')}
        </h2>
        <p className="mt-6 text-cp-cocoa-3 text-base md:text-lg leading-relaxed">
          {t('body')}
        </p>
        <PatternBar kind="dots" color={colors.sage} height={12} className="mt-10 opacity-60" />
        <p className="mt-6 font-mono text-sm text-cp-cocoa-3 uppercase tracking-wider">
          {t('footnote')}
        </p>
      </div>
    </section>
  );
}
