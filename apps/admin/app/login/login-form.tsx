'use client';

import { useState, useTransition } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import type { Route } from 'next';

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await signIn('credentials', { email, password, redirect: false });
      if (res?.error) {
        setError('Identifiants invalides');
        return;
      }
      router.push('/kyc' as Route);
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-cp-cocoa">Email</label>
        <input
          type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-cp border border-[var(--cp-line-2,rgba(36,23,18,0.18))] bg-white px-4 py-2"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-cp-cocoa">Mot de passe</label>
        <input
          type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-cp border border-[var(--cp-line-2,rgba(36,23,18,0.18))] bg-white px-4 py-2"
        />
      </div>
      {error && <p className="text-sm text-cp-bad">{error}</p>}
      <button
        type="submit" disabled={pending}
        className="w-full rounded-full bg-cp-cocoa text-cp-cream py-2 font-semibold disabled:opacity-50"
      >
        {pending ? 'Connexion…' : 'Se connecter'}
      </button>
    </form>
  );
}
