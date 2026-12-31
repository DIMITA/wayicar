'use client';

import Link from 'next/link';
import { labelOf, toneOf } from '@/config/labels';
import { type Column } from '@/config/types';
import { backendUrl } from '@/lib/api';
import { get, type Row } from '@/lib/data';
import { formatDay, formatMoment, formatMoney, formatNumber } from '@/lib/format';

const NONE = <span className="muted">—</span>;
const isEmpty = (value: unknown) =>
  value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);

const LINKS: Record<string, [string, string]> = {
  user: ['utilisateurs', 'Voir le compte'],
  vehicle: ['vehicules', 'Voir l’annonce'],
  booking: ['reservations', 'Voir la réservation'],
  dispute: ['litiges', 'Voir le litige'],
  contract: ['contrats', 'Voir le contrat'],
};

export function Badge({ code, labels }: { code: string; labels?: Column['labels'] }) {
  return <span className={`badge ${toneOf(code)}`}>{labelOf(code, labels)}</span>;
}

/** Mots des détails techniques ; un mot inconnu reste affiché tel quel. */
const WORDS: Record<string, string> = {
  amount: 'Montant', reason: 'Motif', type: 'Type', status: 'Statut', at: 'Le', start: 'De', end: 'À', key: 'Réglage', value: 'Valeur',
  ownerCompensation: 'Pour le propriétaire', renterRefund: 'Pour le locataire', totalAmount: 'Total', refundAmount: 'Remboursé', authorId: 'Par', userId: 'Compte', role: 'Rôle',
  latitude: 'Latitude', longitude: 'Longitude', dueAt: 'Avant le', message: 'Message', category: 'Sujet', priority: 'Priorité', severity: 'Gravité', roles: 'Rôles', cities: 'Villes', kycStatuses: 'Vérification',
};

function plain(value: unknown): string {
  if (Array.isArray(value)) return value.map(plain).join(', ') || '—';
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (typeof value === 'number') return formatNumber(value);
  if (typeof value === 'object' && value) {
    return Object.entries(value).map(([key, item]) => `${WORDS[key] ?? key} : ${plain(item)}`).join(', ');
  }
  const text = String(value ?? '—');
  if (/^\d{4}-\d\d-\d\dT/.test(text)) return formatMoment(text);
  return /^[A-Z][A-Z_]+$/.test(text) ? labelOf(text) : text;
}

function Details({ value }: { value: unknown }) {
  if (typeof value !== 'object' || !value) return <>{plain(value)}</>;
  const entries = Object.entries(value).filter(([, item]) => !isEmpty(item));
  if (!entries.length) return NONE;
  return (
    <div className="details">
      {entries.map(([key, item]) => (
        <div key={key}>
          <span>{WORDS[key] ?? (/^[A-Z_]+$/.test(key) ? labelOf(key) : key)} :</span> {plain(item)}
        </div>
      ))}
    </div>
  );
}

function Thumb({ url, name }: { url: string; name: string }) {
  const source = backendUrl(url);
  return (
    <a className="thumb" href={source} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={source} alt="" loading="lazy" onError={(event) => event.currentTarget.remove()} />
      {name}
    </a>
  );
}

export function Value({ column, row }: { column: Column; row: Row }) {
  const { key, format = 'text', labels } = column;
  if (Array.isArray(key)) {
    const words = key.map((path) => get(row, path)).filter((word) => !isEmpty(word));
    return words.length ? <>{words.join(' ')}</> : NONE;
  }
  const value = get(row, key);
  if (format === 'boolean' && typeof value === 'boolean') return <>{value ? 'Oui' : 'Non'}</>;
  if (isEmpty(value)) return NONE;
  const link = LINKS[format];
  if (link) return <Link href={`/${link[0]}/${value}`}>{link[1]}</Link>;
  switch (format) {
    case 'money':
      return <>{formatMoney(Number(value))}</>;
    case 'number':
      return <>{formatNumber(Number(value))}</>;
    case 'percent':
      return <>{formatNumber(Number(value))}&nbsp;%</>;
    case 'rating':
      return <>{formatNumber(Number(value))} / 5</>;
    case 'date':
      return <>{formatDay(String(value))}</>;
    case 'datetime':
      return <>{formatMoment(String(value))}</>;
    case 'status':
      return <Badge code={String(value)} labels={labels} />;
    case 'code':
      return <>{labelOf(String(value), labels)}</>;
    case 'codes':
      return (
        <span className="badges">
          {(value as unknown[]).map((item, index) => (
            <span key={index} className="badge">
              {typeof item === 'string' ? labelOf(item, labels) : plain(item)}
            </span>
          ))}
        </span>
      );
    case 'details':
      return <Details value={value} />;
    case 'image':
      return <Thumb url={String(value)} name="Agrandir" />;
    case 'file':
      return (
        <a href={backendUrl(String(value))} target="_blank" rel="noreferrer">
          Ouvrir
        </a>
      );
    case 'files':
      return (
        <span className="thumbs">
          {(value as { side: string; url: string }[]).map(({ side, url }) => (
            <Thumb key={url} url={url} name={labelOf(side)} />
          ))}
        </span>
      );
    case 'sections':
      return (
        <div className="articles">
          {(value as { title: string; body: string }[]).map((article, index) => (
            <section key={index}>
              <h3>{article.title}</h3>
              <p>{article.body}</p>
            </section>
          ))}
        </div>
      );
    case 'hash':
      return <code title={String(value)}>{String(value).slice(0, 16)}…</code>;
    default:
      return <>{labels?.[String(value)] ?? String(value)}</>;
  }
}
