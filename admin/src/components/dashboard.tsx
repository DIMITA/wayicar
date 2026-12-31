'use client';

import Link from 'next/link';
import { useState } from 'react';
import { labelOf } from '@/config/labels';
import { formatIndicator, formatMoment } from '@/lib/format';
import { useSession } from './session';
import { Await, PageHead } from './state';
import { useApi } from './use-api';

interface Indicator {
  code: string;
  label: string;
  unit: string;
  value: number | null;
}
interface Priority {
  type: string;
  id: string;
  label: string;
  reason: string;
  since: string;
}

const VIEWS = ['DIRECTION', 'FINANCE', 'COMPLIANCE', 'SUPPORT', 'TECHNICAL'];
/** Un indicateur qui demande une action mène à l'écran où la faire. */
const SCREENS: Record<string, string> = {
  kycPending: '/verifications',
  kycLate: '/verifications',
  vehiclesToReview: '/vehicules',
  disputesOpen: '/litiges',
  disputesLate: '/litiges?overdue=true',
  refundRequestsPending: '/remboursements',
  complianceAlertsOpen: '/conformite',
  failedPayouts: '/versements?status=FAILED',
  currentRentals: '/reservations?status=IN_PROGRESS',
};
const PRIORITY_SCREENS: Record<string, string> = {
  COMPLIANCE: 'conformite', KYC: 'verifications', VEHICLE: 'vehicules', DISPUTE: 'litiges', PAYOUT: 'versements',
};

export function Dashboard() {
  const { isAdmin } = useSession();
  const [view, setView] = useState(isAdmin ? 'DIRECTION' : 'SUPPORT');
  const board = useApi<{ at: string; indicators: Indicator[] }>(`/admin/dashboards/${view === 'SUPPORT' ? 'support' : view}`);
  const priorities = useApi<Priority[]>('/admin/priorities');

  return (
    <>
      <PageHead title="Tableau de bord" intro={board.data ? `Chiffres du ${formatMoment(board.data.at)}` : undefined}>
        <button type="button" className="button" onClick={board.reload}>Actualiser</button>
      </PageHead>
      {isAdmin && (
        <div className="tabs" role="group" aria-label="Vue">
          {VIEWS.map((code) => (
            <button key={code} type="button" aria-pressed={view === code} onClick={() => setView(code)}>{labelOf(code)}</button>
          ))}
        </div>
      )}
      <Await loaded={board}>
        {({ indicators }) => (
          <dl className="tiles">
            {indicators.map(({ code, label, unit, value }) => (
              <div key={code} className="tile">
                <dt>{SCREENS[code] ? <Link href={SCREENS[code]}>{label}</Link> : label}</dt>
                <dd>{value === null ? '—' : formatIndicator(value, unit)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Await>
      <section className="card">
        <div className="card-head"><h2>À traiter en premier</h2></div>
        <Await loaded={priorities}>
          {(items) =>
            items.length ? (
              <div className="table-wrap">
                <table>
                  <thead><tr><th scope="col">Dossier</th><th scope="col">Pourquoi</th><th scope="col">Depuis</th></tr></thead>
                  <tbody>
                    {items.map(({ type, id, label, reason, since }) => (
                      <tr key={`${type}${id}`}>
                        <td>{PRIORITY_SCREENS[type] ? <Link className="row-link" href={type === 'PAYOUT' ? '/versements?status=FAILED' : `/${PRIORITY_SCREENS[type]}/${id}`}>{label}</Link> : label}</td>
                        <td>{reason}</td>
                        <td>{formatMoment(since)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="empty">Rien d’urgent.</p>
            )
          }
        </Await>
      </section>
    </>
  );
}
