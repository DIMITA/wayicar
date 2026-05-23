import { useTranslations } from 'next-intl';
import type { Persona } from '@/lib/routes';
import type { Step } from '@/lib/landing-content';

export function HowItWorks({ persona }: { persona: Persona }) {
  const t = useTranslations('howItWorks');
  const steps = t.raw(persona) as Step[];

  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="bg-cp-cocoa text-cp-cream py-20"
    >
      <div className="max-w-6xl mx-auto px-6">
        <h2
          id="how-it-works-heading"
          className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight text-center mb-12"
        >
          {t('heading')}
        </h2>
        <div className="grid md:grid-cols-2 gap-6">
          {steps.map((s) => (
            <article
              key={s.num}
              className="bg-cp-cocoa-2 rounded-cp-lg p-6 border border-white/10"
            >
              <div className="flex items-center gap-4">
                <span className="font-mono text-xs opacity-60">{s.num}</span>
                <span className="text-3xl">{s.icon}</span>
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-cp-cream/85 leading-relaxed">{s.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
