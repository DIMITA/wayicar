import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { PatternBar } from './brand/PatternBar';
import { colors } from '@carpool/design-tokens';

const LOGOS = ['kkiapay', 'celtiis', 'wave', 'orange', 'mtn', 'moov'] as const;

export function TrustBand() {
  const t = useTranslations('trust');
  const chips = t.raw('chips') as string[];

  return (
    <section className="bg-cp-paper py-14 border-y border-[var(--cp-line)]">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-wrap gap-3 justify-center">
          {chips.map((c, i) => (
            <span
              key={c}
              className="rounded-full px-4 py-2 text-sm font-medium"
              style={{
                background:
                  i === 0
                    ? 'rgba(95,115,85,0.15)'
                    : i === 1
                    ? 'rgba(232,180,58,0.20)'
                    : 'var(--cp-cream-2)',
                color:
                  i === 0 ? colors.sage2 : i === 1 ? '#7A5A0F' : colors.cocoa2,
              }}
            >
              {c}
            </span>
          ))}
        </div>
        <PatternBar kind="dots" color={colors.sage} height={12} className="mt-8 opacity-60" />
        <p className="mt-6 text-center text-xs uppercase tracking-wider text-cp-cocoa-3 font-mono">
          {t('logos')}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-8 md:gap-12">
          {LOGOS.map((slug) => (
            <Image
              key={slug}
              src={`/logos/${slug}.svg`}
              alt={slug}
              width={88}
              height={28}
              className="h-7 w-auto opacity-80"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
