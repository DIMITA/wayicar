'use client';

import { type Loaded } from './use-api';

/** Chargement, erreur avec nouvel essai, puis le contenu : jamais d'écran vide sans explication. */
export function Await<T>({ loaded, children }: { loaded: Loaded<T>; children: (data: T) => React.ReactNode }) {
  if (loaded.data !== null) return <>{children(loaded.data)}</>;
  if (loaded.error) {
    return (
      <div className="notice danger" role="alert">
        <p>{loaded.error}</p>
        <button type="button" className="button small" onClick={loaded.reload}>Réessayer</button>
      </div>
    );
  }
  return <p className="loading" role="status">Chargement…</p>;
}

export function PageHead({ title, intro, children }: { title: React.ReactNode; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {intro && <p className="muted">{intro}</p>}
      </div>
      {children}
    </div>
  );
}
