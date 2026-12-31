'use client';

import Link from 'next/link';
import { useState } from 'react';
import { type Block, type Section } from '@/config/types';
import { get, meets, routePath, type Row, rowsOf } from '@/lib/data';
import { Actions } from './action-button';
import { DataTable } from './data-table';
import { useSession } from './session';
import { Await } from './state';
import { useApi } from './use-api';
import { Badge, Value } from './value';

export function SectionDetail({ section, id }: { section: Section; id: string }) {
  const [version, setVersion] = useState(0);
  const detail = section.detail!;
  const routeParams = Object.fromEntries([...detail.route.matchAll(/\{(\w+)\}/g)].map(([, name]) => [name!, id]));
  const loaded = useApi<Row>(routePath(detail.route, routeParams));

  return (
    <>
      <Link className="back" href={`/${section.slug}`}>← {section.title}</Link>
      <Await loaded={loaded}>
        {(data) => {
          const row: Row = { ...routeParams, ...(Array.isArray(data) ? { items: data } : data), $id: id };
          const status = detail.status ? get(row, detail.status) : null;
          const done = () => {
            loaded.reload();
            setVersion((current) => current + 1);
          };
          return (
            <>
              <div className="page-head">
                <div className="title-line">
                  <h1><Value column={{ key: detail.title, label: '', format: detail.titleFormat }} row={row} /></h1>
                  {typeof status === 'string' && <Badge code={status} />}
                </div>
                <Actions actions={detail.actions} row={row} onDone={done} meets={meets} />
              </div>
              {detail.blocks.map((block) => (
                <BlockView key={`${block.title}${block.route ? version : ''}`} block={block} row={row} onDone={done} />
              ))}
            </>
          );
        }}
      </Await>
    </>
  );
}

function BlockView({ block, row, onDone }: { block: Block; row: Row; onDone: () => void }) {
  const { can } = useSession();
  const [shown, setShown] = useState(!block.onDemand);
  const allowed = !block.route || can('GET', block.route);
  const loaded = useApi<unknown>(block.route && shown && allowed ? routePath(block.route, row, block.kind === 'table' ? block.params : undefined) : null);
  if (!allowed) return null;
  const content = (source: unknown) => {
    const target = block.of ? get(source, block.of) : source;
    if (block.kind === 'fields') return <Facts block={block} row={(target ?? {}) as Row} />;
    const rows = block.of || block.route ? rowsOf(target) : rowsOf(row);
    return <DataTable title={block.title} columns={block.columns} rows={rows} empty={block.empty ?? 'Rien à afficher.'} actions={block.actions} parent={row} onDone={onDone} />;
  };
  return (
    <section className="card">
      <div className="card-head">
        <h2>{block.title}</h2>
        {block.kind === 'table' && <Actions small actions={block.create} row={row} onDone={onDone} meets={meets} />}
      </div>
      {!shown ? (
        <button type="button" className="button" onClick={() => setShown(true)}>{block.onDemand}</button>
      ) : block.route ? (
        <Await loaded={loaded}>{content}</Await>
      ) : (
        content(row)
      )}
    </section>
  );
}

const WIDE = ['long', 'sections'];

function Facts({ block, row }: { block: Extract<Block, { kind: 'fields' }>; row: Row }) {
  return (
    <dl className="facts">
      {block.items.map((column) => (
        <div key={column.label} className={WIDE.includes(column.format ?? '') ? 'wide' : undefined}>
          <dt>{column.label}</dt>
          <dd><Value column={column} row={row} /></dd>
        </div>
      ))}
    </dl>
  );
}
