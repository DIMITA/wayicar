'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { LiveCounter } from './LiveCounter';

export function StickyCTA({ initialCount }: { initialCount: number }) {
  const t = useTranslations('sticky');
  const [hidden, setHidden] = useState(false);
  const obsRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const target = document.getElementById('waitlist');
    if (!target) return;
    obsRef.current = new IntersectionObserver(
      (entries) => {
        setHidden(entries[0].isIntersecting);
      },
      { threshold: 0.1 },
    );
    obsRef.current.observe(target);
    return () => obsRef.current?.disconnect();
  }, []);

  return (
    <div
      aria-hidden={hidden}
      className={`md:hidden fixed bottom-0 left-0 right-0 z-50 bg-cp-cocoa text-cp-cream p-3 flex items-center justify-between gap-3 transition-transform ${
        hidden ? 'translate-y-full' : 'translate-y-0'
      }`}
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
    >
      <div className="text-xs leading-tight">
        <strong className="font-display text-base">
          <LiveCounter initial={initialCount} translationKey="sticky.counter" />
        </strong>
      </div>
      <a
        href="#waitlist"
        className="rounded-full bg-cp-terra px-4 py-2 text-sm font-semibold whitespace-nowrap text-white"
      >
        {t('cta')}
      </a>
    </div>
  );
}
