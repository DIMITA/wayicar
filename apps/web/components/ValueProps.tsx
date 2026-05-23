import { useTranslations } from 'next-intl';
import type { Persona } from '@/lib/routes';

type Item = { icon: string; title: string; body: string };

export function ValueProps({ persona }: { persona: Persona }) {
  const t = useTranslations('valueProps');
  const items = t.raw(persona) as Item[];

  return (
    <section className="bg-cp-cream py-14" aria-labelledby="value-props-heading">
      <h2 id="value-props-heading" className="sr-only">{t('sectionHeading')}</h2>
      <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-3 gap-6">
        {items.map((item) => (
          <div key={item.title} className="bg-white rounded-cp-lg p-6 border border-[var(--cp-line)]">
            <div className="text-3xl">{item.icon}</div>
            <h3 className="mt-3 font-display text-xl text-cp-cocoa">{item.title}</h3>
            <p className="mt-1 text-sm text-cp-cocoa-3 leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
