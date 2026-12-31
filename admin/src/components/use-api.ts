'use client';

import { useCallback, useEffect, useState } from 'react';
import { request } from '@/lib/api';

export interface Loaded<T> {
  data: T | null;
  error: string | null;
  reload: () => void;
}

/** Lecture d'une route ; `null` : rien à lire pour l'instant. */
export function useApi<T>(path: string | null): Loaded<T> {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string | null }>({
    path: null,
    data: null,
    error: null,
  });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    if (!path) return;
    let current = true;
    request<T>(path)
      .then(({ data }) => current && setState({ path, data, error: null }))
      .catch((problem: Error) => current && setState({ path, data: null, error: problem.message }));
    return () => {
      current = false;
    };
  }, [path, version]);

  // Une autre adresse : l'ancienne réponse ne doit pas s'afficher sous le nouveau titre.
  const fresh = state.path === path;
  return { data: fresh ? state.data : null, error: fresh ? state.error : null, reload };
}
