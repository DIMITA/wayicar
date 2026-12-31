'use client';

import { useSearchParams } from 'next/navigation';
import { SECTIONS } from '@/config/sections';
import { get, type Row } from '@/lib/data';
import { DataTable } from './data-table';
import { Await, PageHead } from './state';
import { useApi } from './use-api';

const GROUPS = { users: 'utilisateurs', vehicles: 'vehicules', bookings: 'reservations', disputes: 'litiges' };

export function GlobalSearch() {
  const term = useSearchParams().get('q') ?? '';
  const loaded = useApi<Record<keyof typeof GROUPS, Row[]>>(term.length > 1 ? `/admin/search?q=${encodeURIComponent(term)}` : null);
  return (
    <>
      <PageHead title={`Recherche : ${term}`} />
      <Await loaded={loaded}>
        {(found) => (
          <>
            {Object.values(found).every((rows) => !rows.length) && <p className="empty">Aucun résultat.</p>}
            {Object.entries(GROUPS).map(([name, slug]) => {
              const rows = found[name as keyof typeof GROUPS] ?? [];
              const section = SECTIONS.find((candidate) => candidate.slug === slug)!;
              if (!rows.length) return null;
              // La recherche renvoie moins de champs que la liste : une colonne vide partout est retirée.
              const columns = section.list.columns.filter(({ key }) => rows.some((row) => [key].flat().some((path) => get(row, path) !== undefined)));
              return (
                <section key={name} className="card">
                  <div className="card-head"><h2>{section.title}</h2></div>
                  <DataTable title={section.title} columns={columns} rows={rows} empty="" hrefOf={(row) => `/${slug}/${row.id}`} onDone={loaded.reload} />
                </section>
              );
            })}
          </>
        )}
      </Await>
    </>
  );
}
