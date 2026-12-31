'use client';

import Link from 'next/link';
import { type Action, type Column } from '@/config/types';
import { get, meets, type Row } from '@/lib/data';
import { Actions } from './action-button';
import { useSession } from './session';
import { Value } from './value';

const NUMERIC = ['money', 'number', 'percent'];
const classOf = ({ format }: Column) =>
  NUMERIC.includes(format ?? '') ? 'number' : format === 'long' ? 'long' : undefined;

interface Props {
  title: string;
  columns: Column[];
  rows: Row[];
  empty: string;
  hrefOf?: (row: Row) => string | null;
  actions?: Action[];
  parent?: Row;
  onDone: () => void;
}

export function DataTable({ title, columns, rows, empty, hrefOf, actions = [], parent, onDone }: Props) {
  const { can } = useSession();
  if (!rows.length) return <p className="empty">{empty}</p>;
  const scoped = rows.map((row): Row => (parent ? { ...row, $parent: parent } : row));
  const withActions = actions.some(({ method, route, when }) => can(method, route) && scoped.some((row) => meets(row, when)));
  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.label} scope="col" className={classOf(column)}>{column.label}</th>
            ))}
            {withActions && <th scope="col" className="actions-cell"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {scoped.map((row, index) => {
            const href = hrefOf?.(row);
            return (
              <tr key={String(get(row, 'id') ?? index)}>
                {columns.map((column, position) => (
                  <td key={column.label} className={classOf(column)}>
                    {position === 0 && href ? (
                      <Link className="row-link" href={href}><Value column={column} row={row} /></Link>
                    ) : (
                      <Value column={column} row={row} />
                    )}
                  </td>
                ))}
                {withActions && <td className="actions-cell"><Actions small actions={actions} row={row} onDone={onDone} meets={meets} /></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
