import { useTranslations } from 'next-intl';
import type { FAQItem } from '@/lib/landing-content';

export function FAQ() {
  const t = useTranslations('faq');
  const items = t.raw('items') as FAQItem[];

  return (
    <section
      aria-labelledby="faq-heading"
      className="bg-cp-paper py-20"
    >
      <div className="max-w-3xl mx-auto px-6">
        <h2
          id="faq-heading"
          className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight text-center mb-12 text-cp-cocoa"
        >
          {t('heading')}
        </h2>
        <div className="space-y-3">
          {items.map((it) => (
            <details
              key={it.q}
              className="group rounded-cp bg-white border border-[var(--cp-line)] open:border-cp-cocoa-3"
            >
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 px-5 py-4 font-semibold text-cp-cocoa">
                <span>{it.q}</span>
                <span aria-hidden className="text-cp-cocoa-3 group-open:rotate-180 transition-transform">▾</span>
              </summary>
              <p className="px-5 pb-5 text-cp-cocoa-3 text-sm leading-relaxed">{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
