import Image from 'next/image';
import { useTranslations } from 'next-intl';

export function Manifesto() {
  const t = useTranslations('manifesto');

  return (
    <section
      aria-labelledby="manifesto-heading"
      className="bg-cp-cocoa-2 text-cp-cream py-20"
    >
      <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-5 gap-10 items-center">
        <div className="md:col-span-3">
          <h2
            id="manifesto-heading"
            className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight"
          >
            {t('heading')}
          </h2>
          <div className="mt-6 space-y-4 text-cp-cream/90 text-base md:text-lg leading-relaxed">
            <p>{t('body1')}</p>
            <p>{t('body2')}</p>
            <p>{t('body3')}</p>
          </div>
          <p className="mt-6 font-mono text-sm text-cp-cream/70">{t('signature')}</p>
        </div>
        <div className="md:col-span-2 relative aspect-square rounded-cp-lg overflow-hidden">
          <Image
            src={t('image')}
            alt={t('imageAlt')}
            fill
            sizes="(min-width: 768px) 480px, 100vw"
            loading="lazy"
            style={{ objectFit: 'cover' }}
          />
        </div>
      </div>
    </section>
  );
}
