'use client';

import { toDataURL } from 'qrcode';
import { useState } from 'react';
import { request } from '@/lib/api';
import { formatMoment } from '@/lib/format';
import { FieldInput } from './fields';
import { useSession } from './session';
import { Await, PageHead } from './state';
import { useApi } from './use-api';

interface Status {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
}

export function Security() {
  const { notify } = useSession();
  const status = useApi<Status>('/me/mfa');
  const [setup, setSetup] = useState<{ secret: string; image: string } | null>(null);
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const attempt = (work: () => Promise<void>) => async (event?: React.SyntheticEvent) => {
    event?.preventDefault();
    setError(null);
    try {
      await work();
      setCode('');
    } catch (problem) {
      setError((problem as Error).message);
    }
  };
  const start = attempt(async () => {
    const { data } = await request<{ secret: string; otpauthUri: string }>('/me/mfa', { method: 'POST' });
    setSetup({ secret: data.secret, image: await toDataURL(data.otpauthUri, { margin: 1, width: 192 }) });
  });
  const confirm = attempt(async () => {
    const { data } = await request<{ recoveryCodes: string[] }>('/me/mfa/confirm', { method: 'POST', body: { code: code.trim() } });
    setRecovery(data.recoveryCodes);
    setSetup(null);
    status.reload();
  });
  const disable = attempt(async () => {
    await request('/me/mfa', { method: 'DELETE', body: { code: code.trim() } });
    notify('Double authentification coupée.');
    status.reload();
  });
  const codeField = (
    <FieldInput field={{ name: 'code', label: 'Code à 6 chiffres', type: 'text', required: true }} value={code} onChange={(value) => setCode(String(value))} />
  );

  return (
    <>
      <PageHead title="Sécurité du compte" intro="La double authentification protège l’accès à l’administration." />
      <section className="card">
        <div className="card-head"><h2>Double authentification</h2></div>
        {error && <p role="alert" className="notice danger">{error}</p>}
        {recovery && (
          <div className="notice warning">
            <p>Notez ces codes de secours et gardez-les à l’abri. Ils ne seront plus affichés. Chacun sert une seule fois, si vous perdez votre téléphone.</p>
            <ul>{recovery.map((item) => <li key={item}><code>{item}</code></li>)}</ul>
          </div>
        )}
        <Await loaded={status}>
          {({ enabled, enabledAt, recoveryCodesLeft }) =>
            enabled ? (
              <form className="form" onSubmit={disable}>
                <p>Active{enabledAt && ` depuis le ${formatMoment(enabledAt)}`}. Codes de secours restants : {recoveryCodesLeft}.</p>
                {codeField}
                <div className="actions"><button type="submit" className="button danger">Couper</button></div>
              </form>
            ) : setup ? (
              <form className="form" onSubmit={confirm}>
                <p>Scannez ce code avec votre application (Google Authenticator, Aegis…), puis saisissez les 6 chiffres qu’elle affiche.</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="qr" src={setup.image} alt="Code à scanner avec votre application" />
                <p>Ou saisissez cette clé : <code>{setup.secret}</code></p>
                {codeField}
                <div className="actions"><button type="submit" className="button primary">Activer</button></div>
              </form>
            ) : (
              <div className="form">
                <p>Elle n’est pas active.</p>
                <div className="actions"><button type="button" className="button primary" onClick={start}>Commencer</button></div>
              </div>
            )
          }
        </Await>
      </section>
    </>
  );
}
