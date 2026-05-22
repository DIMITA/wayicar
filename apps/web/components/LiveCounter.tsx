'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

type Props = {
  initial: number;
  translationKey: 'sticky.counter';
};

export function LiveCounter({ initial, translationKey }: Props) {
  const t = useTranslations();
  const [count, setCount] = useState(initial);
  const esRef = useRef<EventSource | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;

    function startPolling() {
      pollRef.current = setInterval(async () => {
        if (cancelled) return;
        try {
          const r = await fetch('/api/counter', { cache: 'no-store' });
          const data = await r.json();
          if (!cancelled) setCount(data.count);
        } catch {
          // ignore transient fetch errors
        }
      }, 5000);
    }

    function startSSE() {
      const es = new EventSource('/api/counter/stream');
      esRef.current = es;
      es.addEventListener('count', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          if (!cancelled) setCount(data.count);
        } catch {
          // ignore parse errors
        }
      });
      es.onerror = () => {
        es.close();
        esRef.current = null;
        if (!cancelled) startPolling();
      };
    }

    if (typeof EventSource !== 'undefined') startSSE();
    else startPolling();

    return () => {
      cancelled = true;
      esRef.current?.close();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  return <span>{t(translationKey, { count })}</span>;
}
