'use client';

import Image from 'next/image';
import { useState } from 'react';
import { FieldInput } from './fields';

export function LoginForm({ target }: { target: string }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: React.SubmitEvent) {
    event.preventDefault();
    if (!identifier.trim() || !password) return setError('Saisissez votre identifiant et votre mot de passe.');
    setSending(true);
    setError(null);
    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password, mfaCode: mfaCode.trim() || undefined }),
      });
      if (response.ok) return location.assign(target);
      const { code, message } = await response.json();
      if (code === 'MFA_REQUIRED') setNeedsCode(true);
      setError(code === 'MFA_REQUIRED' ? null : message);
    } catch {
      setError('Le service ne répond pas. Réessayez dans un instant.');
    }
    setSending(false);
  }

  return (
    <form className="card form" noValidate onSubmit={submit}>
      <div>
        <Image src="/wayicar_symbol.svg" alt="Wayicar" width={64} height={56} unoptimized priority />
        <h1>Administration</h1>
        <p className="muted">Espace réservé à l’équipe Wayicar.</p>
      </div>
      <div className="field">
        <label htmlFor="identifiant">Téléphone ou e-mail</label>
        <input id="identifiant" autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="mot-de-passe">Mot de passe</label>
        <input id="mot-de-passe" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </div>
      {needsCode && (
        <FieldInput
          field={{ name: 'mfaCode', label: 'Code de votre application', type: 'text', required: true, help: 'Ou un code de secours.' }}
          value={mfaCode}
          onChange={(value) => setMfaCode(String(value))}
        />
      )}
      {error && <p role="alert" className="notice danger">{error}</p>}
      <button type="submit" className="button primary" disabled={sending}>{sending ? 'Connexion…' : 'Se connecter'}</button>
    </form>
  );
}
