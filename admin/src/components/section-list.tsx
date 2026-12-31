'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { labelOf } from '@/config/labels';
import { type Filter, type Section } from '@/config/types';
import { get, meets, type Row, rowsOf, targetOf, toQuery } from '@/lib/data';
import { formatNumber } from '@/lib/format';
import { Actions } from './action-button';
import { DataTable } from './data-table';
import { useSession } from './session';
import { Await, PageHead } from './state';
import { useApi } from './use-api';
import { Value } from './value';

type Query = Record<string, string | string[]>;

/** Les filtres vivent dans l'adresse : une vue se partage et le retour arrière la retrouve. */
function queryOf(section: Section, search: URLSearchParams): Query {
  const query: Query = {};
  for (const name of new Set(search.keys())) {
    const values = search.getAll(name);
    query[name] = values.length > 1 ? values : values[0]!;
  }
  for (const [name, value] of Object.entries(section.list.query ?? {})) query[name] ??= value;
  return query;
}

export function SectionList({ section }: { section: Section }) {
  const router = useRouter();
  const pathname = usePathname();
  const query = queryOf(section, useSearchParams());
  const loaded = useApi<unknown>(`${targetOf(section.list.route)}${toQuery(query)}`);
  const go = (next: Query) => router.push(`${pathname}${toQuery(next)}`);

  return (
    <>
      <PageHead title={section.title} intro={section.intro}>
        <Actions actions={section.create} row={{}} onDone={loaded.reload} meets={meets} />
      </PageHead>
      {section.stats && <Stats section={section} />}
      {section.list.filters && <Filters filters={section.list.filters} query={query} onChange={go} />}
      <div className="card flush">
        <Await loaded={loaded}>
          {(data) => (
            <>
              <DataTable
                title={section.title}
                columns={section.list.columns}
                rows={rowsOf(data)}
                empty={section.list.empty}
                actions={section.list.actions}
                hrefOf={(row) => detailHref(section, row)}
                onDone={loaded.reload}
              />
              <Pagination data={data} onPage={(page) => go({ ...query, page: String(page) })} />
            </>
          )}
        </Await>
      </div>
    </>
  );
}

function detailHref({ slug, detail, list }: Section, row: Row): string | null {
  const id = detail && list.detailId ? get(row, list.detailId) : null;
  return id ? `/${slug}/${encodeURIComponent(String(id))}` : null;
}

function Stats({ section }: { section: Section }) {
  const { can } = useSession();
  const { route, items } = section.stats!;
  const { data } = useApi<Row>(can('GET', route) ? targetOf(route) : null);
  if (!data) return null;
  return (
    <dl className="tiles">
      {items.map((column) => (
        <div key={column.label} className="tile">
          <dt>{column.label}</dt>
          <dd><Value column={column} row={data} /></dd>
        </div>
      ))}
    </dl>
  );
}

function Pagination({ data, onPage }: { data: unknown; onPage: (page: number) => void }) {
  const { total, page, pageSize } = (data ?? {}) as { total?: number; page?: number; pageSize?: number };
  if (total === undefined || !page || !pageSize || !total) return null;
  const last = Math.ceil(total / pageSize);
  return (
    <nav className="pagination" aria-label="Pages">
      <span>{formatNumber(total)} {total > 1 ? 'résultats' : 'résultat'} · page {page} sur {last}</span>
      <span className="actions">
        <button type="button" className="button small" disabled={page <= 1} onClick={() => onPage(page - 1)}>Précédente</button>
        <button type="button" className="button small" disabled={page >= last} onClick={() => onPage(page + 1)}>Suivante</button>
      </span>
    </nav>
  );
}

function Filters({ filters, query, onChange }: { filters: Filter[]; query: Query; onChange: (query: Query) => void }) {
  const known = Object.fromEntries(
    Object.entries(query).filter(([name]) => name !== 'page' && !filters.some((filter) => filter.name === name)),
  );
  return (
    <form
      className="filters"
      aria-label="Filtres"
      key={JSON.stringify(query)}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const next: Query = { ...known };
        for (const { name } of filters) next[name] = form.getAll(name).map(String).filter(Boolean);
        onChange(next);
      }}
    >
      {filters.map((filter) => <FilterInput key={filter.name} filter={filter} value={query[filter.name]} />)}
      <button type="submit" className="button primary">Filtrer</button>
      <button type="button" className="button" onClick={() => onChange({})}>Effacer</button>
    </form>
  );
}

function FilterInput({ filter, value }: { filter: Filter; value?: string | string[] }) {
  const id = `filtre-${filter.name}`;
  const selected = [value ?? []].flat();
  if (filter.type === 'flag') {
    return (
      <label className="check">
        <input type="checkbox" name={filter.name} value="true" defaultChecked={selected.includes('true')} />
        {filter.label}
      </label>
    );
  }
  if (filter.type === 'multi') {
    return (
      <div className="field">
        <span className="label">{filter.label}</span>
        <details className="filter-list">
          <summary>{selected.length ? selected.map((code) => labelOf(code)).join(', ') : 'Choisir'}</summary>
          <div>
            {filter.options!.map((option) => (
              <label key={option.value} className="check">
                <input type="checkbox" name={filter.name} value={option.value} defaultChecked={selected.includes(option.value)} />
                {option.label ?? labelOf(option.value)}
              </label>
            ))}
          </div>
        </details>
      </div>
    );
  }
  return (
    <div className={`field ${filter.type === 'text' ? 'wide' : ''}`}>
      <label htmlFor={id}>{filter.label}</label>
      {filter.type === 'select' ? (
        <select id={id} name={filter.name} defaultValue={selected[0] ?? ''}>
          <option value="">Tous</option>
          {filter.options!.map((option) => (
            <option key={option.value} value={option.value}>{option.label ?? labelOf(option.value)}</option>
          ))}
        </select>
      ) : (
        <input id={id} name={filter.name} type={filter.type === 'day' ? 'date' : 'text'} placeholder={filter.placeholder} defaultValue={selected[0] ?? ''} />
      )}
    </div>
  );
}
