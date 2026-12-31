'use client';

import { useState } from 'react';
import { labelOf } from '@/config/labels';
import { remove, file } from '@/config/kit';
import { request } from '@/lib/api';
import { get, meets, type Row } from '@/lib/data';
import { formatMoment } from '@/lib/format';
import { amountsText, amountsValue, catalogText, catalogValue, CATEGORIES, listValue, type Setting, settingText, type Tier } from '@/lib/settings';
import { Actions } from './action-button';
import { DataTable } from './data-table';
import { FieldInput } from './fields';
import { Modal } from './modal';
import { useSession } from './session';
import { Await, PageHead } from './state';
import { useApi } from './use-api';

export function SettingsBoard() {
  const { can } = useSession();
  const editable = can('PATCH', '/settings/{key}');
  const settings = useApi<Setting[]>('/admin/settings');
  const schedules = useApi<Row[]>(can('GET', '/settings/schedules') ? '/admin/settings/schedules' : null);
  const [term, setTerm] = useState('');
  const [edited, setEdited] = useState<Setting | null>(null);
  const reload = () => {
    settings.reload();
    schedules.reload();
  };
  const matches = ({ label, key }: Setting) => `${label} ${key}`.toLowerCase().includes(term.toLowerCase());

  return (
    <>
      <PageHead title="Réglages" intro="Un réglage critique attend l’accord d’un second administrateur.">
        <Actions actions={[file('Exporter', '/settings/export')]} row={{}} onDone={reload} meets={meets} />
      </PageHead>
      <div className="filters">
        <div className="field wide">
          <label htmlFor="reglage">Chercher un réglage</label>
          <input id="reglage" type="search" value={term} onChange={(event) => setTerm(event.target.value)} />
        </div>
      </div>
      {!!schedules.data?.length && (
        <section className="card">
          <div className="card-head"><h2>Changements prévus</h2></div>
          <DataTable
            title="Changements prévus"
            columns={[{ key: 'key', label: 'Réglage' }, { key: 'value', label: 'Nouvelle valeur', format: 'details' }, { key: 'applyAt', label: 'À partir du', format: 'datetime' }, { key: 'status', label: 'Statut', format: 'status' }]}
            rows={schedules.data}
            empty=""
            actions={[remove('Annuler', '/settings/schedules/{id}', { danger: true, when: [{ key: 'status', in: ['PLANNED'] }] })]}
            onDone={reload}
          />
        </section>
      )}
      <Await loaded={settings}>
        {(all) => {
          const shown = all.filter(matches);
          if (!shown.length) return <p className="empty">Aucun réglage ne correspond.</p>;
          return [...new Set(shown.map(({ category }) => category))].map((category) => (
            <section key={category} className="card">
              <div className="card-head"><h2>{CATEGORIES[category] ?? category}</h2></div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th scope="col">Réglage</th><th scope="col">Valeur</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {shown.filter((setting) => setting.category === category).map((setting) => (
                      <tr key={setting.key}>
                        <td>{setting.label} {setting.critical && <span className="badge warning">Critique</span>}</td>
                        <td className="long">{settingText(setting, setting.value)}</td>
                        <td><div className="row-actions"><button type="button" className="button small" onClick={() => setEdited(setting)}>{editable ? 'Modifier' : 'Historique'}<span className="sr-only"> : {setting.label}</span></button></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ));
        }}
      </Await>
      {edited && <SettingDialog setting={edited} editable={editable} onClose={() => setEdited(null)} onDone={reload} />}
    </>
  );
}

const startOf = ({ kind, value }: Setting): unknown => {
  if (kind === 'list') return (value as string[]).join('\n');
  if (kind === 'catalog') return catalogText(value as Record<string, string[]>);
  if (kind === 'countryAmounts') return amountsText(value as Record<string, number>);
  return kind === 'integer' ? String(value) : value;
};
const valueOf = (kind: Setting['kind'], draft: unknown): unknown => {
  if (kind === 'list') return listValue(String(draft));
  if (kind === 'catalog') return catalogValue(String(draft));
  if (kind === 'countryAmounts') return amountsValue(String(draft));
  return kind === 'integer' ? Number(draft) : draft;
};

function SettingDialog({ setting, editable, onClose, onDone }: { setting: Setting; editable: boolean; onClose: () => void; onDone: () => void }) {
  const { notify } = useSession();
  const [draft, setDraft] = useState(() => startOf(setting));
  const [applyAt, setApplyAt] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const history = useApi<{ id: number; from: unknown; to: unknown; createdAt: string }[]>(`/admin/settings/${setting.key}/history`);

  async function send(path: string, method: string, body: object) {
    setError(null);
    try {
      const { data } = await request(`/admin/settings/${setting.key}${path}`, { method, body: { ...body, ...(reason.trim() && { reason: reason.trim() }) } });
      notify(get(data, 'approval') ? 'Demande envoyée. Un autre administrateur doit l’accepter.' : applyAt && method === 'PATCH' ? 'Changement programmé.' : 'Réglage enregistré.');
      onDone();
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
    }
  }
  const range = setting.kind === 'integer' ? `Entre ${setting.min} et ${setting.max}${setting.unit ? ` ${setting.unit}` : ''}.` : undefined;

  return (
    <Modal title={setting.label} large={setting.kind !== 'integer' && setting.kind !== 'boolean'} onClose={onClose}>
      {editable && (
        <form
          className="form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void send('', 'PATCH', { value: valueOf(setting.kind, draft), ...(applyAt && { applyAt: new Date(applyAt).toISOString() }) });
          }}
        >
          {setting.kind === 'refundTiers' ? (
            <Tiers value={draft as Record<string, Tier[]>} onChange={setDraft} />
          ) : setting.kind === 'boolean' ? (
            <FieldInput field={{ name: 'value', label: 'Ouvert', type: 'flag' }} value={draft} onChange={setDraft} />
          ) : (
            <FieldInput
              field={{
                name: 'value',
                label: 'Valeur',
                type: setting.kind === 'integer' ? 'integer' : setting.kind === 'date' ? 'day' : 'area',
                required: setting.kind !== 'date' && setting.kind !== 'countryAmounts',
                help: setting.kind === 'list' ? 'Une valeur par ligne.' : setting.kind === 'catalog' ? 'Un groupe par ligne, par exemple « Toyota : Corolla, Yaris ».' : setting.kind === 'countryAmounts' ? 'Un pays par ligne, par exemple « BJ : 500000 ». Un pays absent suit la valeur générale.' : range,
              }}
              value={draft}
              onChange={setDraft}
            />
          )}
          <FieldInput field={{ name: 'applyAt', label: 'À partir du', type: 'moment', help: 'Vide : tout de suite.' }} value={applyAt} onChange={(value) => setApplyAt(String(value))} />
          <FieldInput field={{ name: 'reason', label: 'Motif', type: 'text', required: setting.critical, max: 500 }} value={reason} onChange={(value) => setReason(String(value))} />
          {error && <p role="alert" className="notice danger">{error}</p>}
          <div className="actions">
            <button type="button" className="button" onClick={onClose}>Annuler</button>
            <button type="button" className="button" onClick={() => send('/restore', 'POST', {})}>Revenir à la valeur de départ</button>
            <button type="submit" className="button primary">Enregistrer</button>
          </div>
        </form>
      )}
      <h2>Historique</h2>
      <Await loaded={history}>
        {(changes) =>
          changes.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th scope="col">Date</th><th scope="col">Avant</th><th scope="col">Après</th>{editable && <th scope="col"><span className="sr-only">Actions</span></th>}</tr></thead>
                <tbody>
                  {changes.map((change) => (
                    <tr key={change.id}>
                      <td>{formatMoment(change.createdAt)}</td>
                      <td>{settingText(setting, change.from)}</td>
                      <td>{settingText(setting, change.to)}</td>
                      {editable && <td><button type="button" className="button small" onClick={() => send('/restore', 'POST', { changeId: change.id })}>Remettre</button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">Jamais modifié.</p>
          )
        }
      </Await>
      {!editable && <div className="actions"><button type="button" className="button" onClick={onClose}>Fermer</button></div>}
    </Modal>
  );
}

function Tiers({ value, onChange }: { value: Record<string, Tier[]>; onChange: (value: Record<string, Tier[]>) => void }) {
  return (
    <>
      {Object.entries(value).map(([policy, tiers]) => {
        const change = (next: Tier[]) => onChange({ ...value, [policy]: next });
        return (
          <fieldset key={policy}>
            <legend>{labelOf(policy)}</legend>
            {tiers.map((tier, index) => {
              const edit = (part: Partial<Tier>) => change(tiers.map((item, position) => (position === index ? { ...item, ...part } : item)));
              return (
                <div key={index} className="inline">
                  <input aria-label="Part remboursée, en pour cent" inputMode="numeric" value={tier.refundPercent} onChange={(event) => edit({ refundPercent: Number(event.target.value) || 0 })} />
                  <span>% jusqu’à</span>
                  <input aria-label="Heures avant le départ" inputMode="numeric" value={tier.minHoursBeforeStart} onChange={(event) => edit({ minHoursBeforeStart: Number(event.target.value) || 0 })} />
                  <span>h avant le départ</span>
                  <button type="button" className="button small" onClick={() => change(tiers.filter((_, position) => position !== index))}>Retirer</button>
                </div>
              );
            })}
            <button type="button" className="button small" onClick={() => change([...tiers, { minHoursBeforeStart: 0, refundPercent: 0 }])}>Ajouter un palier</button>
          </fieldset>
        );
      })}
    </>
  );
}
