'use client';

import { useState } from 'react';
import { labelOf } from '@/config/labels';
import { type Demand, demandGrid, lastDays } from '@/lib/analytics';
import { toQuery } from '@/lib/data';
import { formatIndicator, formatMoney, formatNumber } from '@/lib/format';
import { Await, PageHead } from './state';
import { useApi } from './use-api';

interface Share {
  name: string;
  bookings: number;
  volume: number;
}
interface Overview {
  conversionPercent: number | null;
  cancellationPercent: number | null;
  occupancyPercent: number | null;
  retentionPercent: number | null;
  growthPercent: number | null;
  nextMonthVolume: number | null;
  months: { month: string; bookings: number; volume: number }[];
  cities: Share[];
  categories: Share[];
  demand: Demand[];
}

const month = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const percent = (value: number | null) => (value === null ? '—' : formatIndicator(value, '%'));

export function Analytics() {
  const [period, setPeriod] = useState<Record<string, string>>(() => lastDays(365));
  const loaded = useApi<Overview>(`/admin/analytics${toQuery(period)}`);
  return (
    <>
      <PageHead title="Analyses" intro="Activité des locations sur la période choisie." />
      <form
        className="filters"
        onSubmit={(event) => {
          event.preventDefault();
          setPeriod(Object.fromEntries([...new FormData(event.currentTarget)].map(([name, value]) => [name, String(value)])));
        }}
      >
        <div className="field"><label htmlFor="from">Du</label><input id="from" name="from" type="date" required defaultValue={period.from} /></div>
        <div className="field"><label htmlFor="to">Au</label><input id="to" name="to" type="date" required defaultValue={period.to} /></div>
        <div className="field"><label htmlFor="city">Ville</label><input id="city" name="city" /></div>
        <button type="submit" className="button primary">Afficher</button>
      </form>
      <Await loaded={loaded}>{(data) => <Figures data={data} />}</Await>
    </>
  );
}

function Figures({ data }: { data: Overview }) {
  const tiles: [string, string][] = [
    ['Demandes devenues des locations', percent(data.conversionPercent)],
    ['Locations annulées', percent(data.cancellationPercent)],
    ['Occupation des véhicules', percent(data.occupancyPercent)],
    ['Clients revenus', percent(data.retentionPercent)],
    ['Évolution du dernier mois', percent(data.growthPercent)],
    ['Volume estimé le mois prochain', data.nextMonthVolume === null ? '—' : formatMoney(data.nextMonthVolume)],
  ];
  return (
    <>
      <dl className="tiles">
        {tiles.map(([label, value]) => <div key={label} className="tile"><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className="columns">
        <Bars title="Volume par mois" rows={data.months.map(({ month: name, ...rest }) => ({ name: month.format(new Date(`${name}-15`)), ...rest }))} />
        <Bars title="Volume par ville" rows={data.cities} />
        <Bars title="Volume par catégorie" rows={data.categories.map((row) => ({ ...row, name: labelOf(row.name) }))} />
        <Heat demand={data.demand} />
      </div>
    </>
  );
}

function Bars({ title, rows }: { title: string; rows: Share[] }) {
  const [asTable, setAsTable] = useState(false);
  const highest = Math.max(...rows.map(({ volume }) => volume), 1);
  return (
    <section className="card">
      <div className="card-head">
        <h2>{title}</h2>
        {rows.length > 0 && <button type="button" className="button small" onClick={() => setAsTable(!asTable)}>{asTable ? 'Voir le graphique' : 'Voir le tableau'}</button>}
      </div>
      {!rows.length ? (
        <p className="empty">Aucune location sur la période.</p>
      ) : asTable ? (
        <table>
          <thead><tr><th scope="col">Nom</th><th scope="col" className="number">Locations</th><th scope="col" className="number">Volume</th></tr></thead>
          <tbody>{rows.map((row) => <tr key={row.name}><td>{row.name}</td><td className="number">{formatNumber(row.bookings)}</td><td className="number">{formatMoney(row.volume)}</td></tr>)}</tbody>
        </table>
      ) : (
        <div className="bars">
          {rows.map((row) => (
            <div key={row.name} className="bar" title={`${row.name} : ${formatMoney(row.volume)}, ${formatNumber(row.bookings)} locations`}>
              <span>{row.name}</span>
              <span className="track"><span className="fill" style={{ width: `${(row.volume / highest) * 100}%` }} /></span>
              <strong>{formatMoney(row.volume)}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Heat({ demand }: { demand: Demand[] }) {
  const grid = demandGrid(demand);
  const highest = Math.max(...grid.flatMap(({ slots }) => slots), 1);
  return (
    <section className="card">
      <div className="card-head"><h2>Demandes par jour et par heure</h2></div>
      <div className="table-wrap">
        <table className="heat">
          <thead>
            <tr><th scope="col"><span className="sr-only">Jour</span></th>{Array.from({ length: 12 }, (_, slot) => <th key={slot} scope="col">{slot * 2} h</th>)}</tr>
          </thead>
          <tbody>
            {grid.map(({ day, slots }) => (
              <tr key={day}>
                <th scope="row">{day}</th>
                {slots.map((requests, slot) => (
                  <td key={slot} title={`${day}, ${slot * 2} h à ${slot * 2 + 2} h : ${requests} demandes`}>
                    <span style={{ background: `color-mix(in oklab, var(--vert-500) ${Math.round((requests / highest) * 45)}%, var(--neutre-100))` }}>{requests || ''}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
