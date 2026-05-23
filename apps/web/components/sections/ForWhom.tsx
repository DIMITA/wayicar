import { useTranslations } from 'next-intl';
import type { UseCase } from '@/lib/landing-content';

export function ForWhom() {
  const t = useTranslations('forWhom');
  const items = t.raw('items') as UseCase[];

  return (
    <section
      aria-labelledby="for-whom-heading"
      className="bg-gradient-to-b from-cp-cream-2 to-cp-cream-3 py-20"
    >
      <div className="max-w-6xl mx-auto px-6">
        <h2
          id="for-whom-heading"
          className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight text-center mb-12 text-cp-cocoa"
        >
          {t('heading')}
        </h2>
        <div className="grid md:grid-cols-2 gap-6">
          {items.map((it) => (
            <article
              key={it.title}
              className="bg-white rounded-cp-lg p-6 border border-[var(--cp-line)]"
            >
              <div className="text-3xl">{it.emoji}</div>
              <h3 className="mt-3 font-display text-xl font-semibold text-cp-cocoa">{it.title}</h3>
              <p className="mt-2 text-sm text-cp-cocoa-3 leading-relaxed">{it.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
