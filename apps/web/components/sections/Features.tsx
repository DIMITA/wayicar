import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { Feature } from '@/lib/landing-content';

export function Features() {
  const t = useTranslations('features');
  const items = t.raw('items') as Feature[];

  return (
    <section
      aria-labelledby="features-heading"
      className="bg-cp-paper py-20"
    >
      <div className="max-w-6xl mx-auto px-6">
        <h2
          id="features-heading"
          className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight text-center mb-16 text-cp-cocoa"
        >
          {t('heading')}
        </h2>
        <div className="space-y-16">
          {items.map((f, i) => (
            <article
              key={f.title}
              className={`grid md:grid-cols-2 gap-10 items-center ${
                i % 2 === 1 ? 'md:[&>*:first-child]:order-2' : ''
              }`}
            >
              <div className="relative aspect-[3/2] rounded-cp-lg overflow-hidden border border-[var(--cp-line)]">
                <Image
                  src={f.image}
                  alt={f.alt}
                  fill
                  sizes="(min-width: 768px) 600px, 100vw"
                  loading="lazy"
                  style={{ objectFit: 'cover' }}
                />
              </div>
              <div>
                <h3 className="font-display text-2xl md:text-3xl font-semibold text-cp-cocoa">
                  {f.title}
                </h3>
                <p className="mt-3 text-cp-cocoa-3 text-base leading-relaxed">{f.body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
