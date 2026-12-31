'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { type Action } from '@/config/types';
import { ApiError, download, request } from '@/lib/api';
import { get, routePath, type Row, toQuery } from '@/lib/data';
import { type FormValues, initialValues, toBody, validate } from '@/lib/form';
import { FieldInput } from './fields';
import { Modal } from './modal';
import { useSession } from './session';
import { Value } from './value';

interface Props {
  action: Action;
  row: Row;
  small?: boolean;
  onDone: () => void;
}

/** Une action sensible renvoie la demande en attente d'un second administrateur. */
const awaitsApproval = (data: unknown) => {
  const approval = (get(data, 'approval') ?? data) as Row | undefined;
  return !!approval && approval.status === 'PENDING' && 'requestedBy' in approval && 'payload' in approval;
};

function bodyOf(action: Action, row: Row, values: FormValues): Record<string, unknown> | undefined {
  const body = {
    ...action.body,
    ...Object.fromEntries(Object.entries(action.bodyFrom ?? {}).map(([name, path]) => [name, get(row, path)])),
    ...toBody(action.fields ?? [], values),
  };
  return action.body || action.bodyFrom || action.fields?.length ? body : undefined;
}

export function ActionButton({ action, row, small, onDone }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const className = ['button', small && 'small', action.primary && 'primary', action.danger && 'danger'].filter(Boolean).join(' ');
  if (action.route.startsWith('#')) {
    return (
      <button type="button" className={className} onClick={() => router.push(routePath(action.route, row, action.params))}>
        {action.label}
      </button>
    );
  }
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {action.label}
      </button>
      {open && <ActionDialog action={action} row={row} onClose={() => setOpen(false)} onDone={onDone} />}
    </>
  );
}

function ActionDialog({ action, row, onClose, onDone }: Omit<Props, 'small'> & { onClose: () => void }) {
  const { notify } = useSession();
  const fields = action.fields ?? [];
  const [values, setValues] = useState(() => initialValues(fields, row));
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<Row | null>(null);

  async function submit(event: React.SubmitEvent) {
    event.preventDefault();
    const found = validate(fields, values);
    setProblems(found);
    if (Object.keys(found).length) return;
    setSending(true);
    setError(null);
    try {
      const path = routePath(action.route, row, action.params, values);
      const { data, file } =
        action.method === 'GET'
          ? await request<Row>(`${path}${toQuery(toBody(fields, values) as Record<string, string>)}`)
          : await request<Row>(path, { method: action.method, body: bodyOf(action, row, values) });
      if (file) download(file);
      else if (action.method === 'GET') {
        download({ blob: new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), name: 'wayicar.json' });
      }
      if (action.result) return setResult(data);
      notify(awaitsApproval(data) ? 'Demande envoyée. Un autre administrateur doit l’accepter.' : (action.done ?? 'C’est fait.'));
      onClose();
      if (action.method !== 'GET') onDone();
    } catch (problem) {
      setError(problem instanceof ApiError || problem instanceof Error ? problem.message : 'Une erreur est survenue.');
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal title={action.label} large={fields.some((field) => field.type === 'sections')} onClose={onClose}>
      {action.help && <p className="muted">{action.help}</p>}
      {result ? (
        <>
          <dl className="facts">
            {action.result!.map((column) => (
              <div key={column.label}>
                <dt>{column.label}</dt>
                <dd><Value column={column} row={result} /></dd>
              </div>
            ))}
          </dl>
          <div className="actions">
            <button type="button" className="button" onClick={onClose}>Fermer</button>
          </div>
        </>
      ) : (
        <form className="form" noValidate onSubmit={submit}>
          {fields.map((field) => (
            <FieldInput
              key={field.name}
              field={field}
              value={values[field.name]}
              problem={problems[field.name]}
              onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))}
            />
          ))}
          {error && <p role="alert" className="notice danger">{error}</p>}
          <div className="actions">
            <button type="button" className="button" onClick={onClose}>Annuler</button>
            <button type="submit" className={`button ${action.danger ? 'solid-danger' : 'primary'}`} disabled={sending}>
              {sending ? 'Envoi…' : action.method === 'GET' ? 'Télécharger' : action.label}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/** Les actions permises à cette personne, pour cette ligne. */
export function Actions({ actions = [], row, small, onDone, meets }: { actions?: Action[]; row: Row; small?: boolean; onDone: () => void; meets: (row: Row, conditions?: Action['when']) => boolean }) {
  const { can } = useSession();
  const offered = actions.filter((action) => can(action.method, action.route) && meets(row, action.when));
  if (!offered.length) return null;
  return (
    <div className={small ? 'row-actions' : 'actions'}>
      {offered.map((action) => (
        <ActionButton key={`${action.label}${action.route}`} action={action} row={row} small={small} onDone={onDone} />
      ))}
    </div>
  );
}
