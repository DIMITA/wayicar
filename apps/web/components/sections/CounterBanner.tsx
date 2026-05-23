import { useTranslations } from 'next-intl';
import { LiveCounter } from '../LiveCounter';

export function CounterBanner({ initialCount }: { initialCount: number }) {
  const t = useTranslations('counterBanner');
  return (
    <section
      aria-labelledby="counter-banner-heading"
      className="bg-gradient-to-br from-cp-cream-2 to-cp-cream-3 py-12"
    >
      <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center gap-8">
        <div className="font-display text-6xl md:text-7xl font-bold text-cp-terra leading-none">
          <LiveCounter initial={initialCount} translationKey="sticky.counter" />
        </div>
        <div className="text-cp-cocoa">
          <h2 id="counter-banner-heading" className="font-display text-2xl font-semibold leading-tight">
            {t('label')}
          </h2>
          <p className="mt-2 text-cp-cocoa-3 text-base leading-relaxed">{t('subtitle')}</p>
        </div>
      </div>
    </section>
  );
}
