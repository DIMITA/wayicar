'use client';

import { type Action, type Field } from '@/config/types';
import { pick, post, remove } from '@/config/kit';
import { lastDays } from '@/lib/analytics';
import { meets, type Row } from '@/lib/data';
import { Actions } from './action-button';
import { DataTable } from './data-table';
import { Await, PageHead } from './state';
import { useApi } from './use-api';

const CODES = 'BOOKINGS VEHICLES USERS PAYMENTS DISPUTES KYC NOTIFICATIONS REVENUE COMMISSIONS PAYOUTS REFUNDS DEPOSITS TAXES';

const exportFields = (): Field[] => {
  const { from, to } = lastDays(30);
  return [
    { name: 'from', label: 'Du', type: 'day', required: true, initial: from },
    { name: 'to', label: 'Au', type: 'day', required: true, initial: to },
    { name: 'city', label: 'Ville', type: 'text', max: 100 },
    pick('format', 'Format', 'CSV XLSX PDF JSON', { required: true, initial: 'XLSX' }),
  ];
};
export const REPORT_ACTIONS = {
  export: (): Action => ({ label: 'Exporter', method: 'GET', route: '/reports/{code}/export', fields: exportFields() }),
  schedule: post('Programmer un envoi', '/reports/schedules', {
    primary: true,
    fields: [
      pick('report', 'Rapport', CODES, { required: true }),
      pick('format', 'Format', 'CSV XLSX PDF JSON', { required: true }),
      pick('frequency', 'Fréquence', 'WEEKLY MONTHLY', { required: true }),
    ],
    help: 'Vous le recevez par e-mail.',
    done: 'Envoi programmé.',
  }),
  cancel: remove('Arrêter', '/reports/schedules/{id}', { danger: true }),
};

export function Reports() {
  const reports = useApi<{ code: string; title: string; columns: string[] }[]>('/admin/reports');
  const schedules = useApi<Row[]>('/admin/reports/schedules');
  return (
    <>
      <PageHead title="Rapports" intro="Exporter les données de la plateforme.">
        <Actions actions={[REPORT_ACTIONS.schedule]} row={{}} onDone={schedules.reload} meets={meets} />
      </PageHead>
      <div className="card flush">
        <Await loaded={reports}>
          {(items) => (
            <DataTable
              title="Rapports"
              columns={[{ key: 'title', label: 'Rapport' }, { key: 'content', label: 'Contenu', format: 'long' }]}
              rows={items.map((report) => ({ ...report, id: report.code, content: report.columns.join(', ') }))}
              empty="Aucun rapport."
              actions={[REPORT_ACTIONS.export()]}
              onDone={reports.reload}
            />
          )}
        </Await>
      </div>
      <section className="card">
        <div className="card-head"><h2>Envois programmés</h2></div>
        <Await loaded={schedules}>
          {(rows) => (
            <DataTable
              title="Envois programmés"
              columns={[{ key: 'report', label: 'Rapport', format: 'code' }, { key: 'format', label: 'Format', format: 'code' }, { key: 'frequency', label: 'Fréquence', format: 'code' }, { key: 'nextRunOn', label: 'Prochain envoi', format: 'date' }]}
              rows={rows}
              empty="Aucun envoi programmé."
              actions={[REPORT_ACTIONS.cancel]}
              onDone={schedules.reload}
            />
          )}
        </Await>
      </section>
    </>
  );
}
