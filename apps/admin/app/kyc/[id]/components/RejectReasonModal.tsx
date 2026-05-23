'use client';

import { useState, useTransition } from 'react';
import { rejectKyc } from '../actions';
import { useRouter } from 'next/navigation';

const presets = [
  'Photo floue',
  'Document expiré',
  'Numéro illisible',
  'Sélfie ne correspond pas au document',
];

export function RejectReasonModal({ kycId, onClose }: { kycId: string; onClose: () => void }) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!reason.trim()) { setError('Raison requise'); return; }
    startTransition(async () => {
      try {
        await rejectKyc(kycId, reason.trim());
        router.push('/kyc');
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Erreur inconnue');
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-cp-cocoa/40 p-4">
      <div className="bg-white rounded-cp-lg max-w-md w-full p-6 space-y-4">
        <h3 className="text-lg font-semibold text-cp-cocoa">Raison du rejet</h3>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button key={p} type="button" onClick={() => setReason(p)}
                    className="text-xs rounded-full bg-cp-cream-2 px-3 py-1 hover:bg-cp-cream-3">
              {p}
            </button>
          ))}
        </div>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4}
                  className="w-full rounded-cp border border-[var(--cp-line)] px-3 py-2 text-sm"
                  placeholder="Détails de la raison" />
        {error && <p className="text-sm text-cp-bad">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={pending}
                  className="rounded-full px-4 py-2 text-sm text-cp-cocoa-3">Annuler</button>
          <button type="button" onClick={submit} disabled={pending}
                  className="rounded-full bg-cp-bad text-white px-4 py-2 text-sm font-semibold disabled:opacity-50">
            {pending ? 'Rejet…' : 'Rejeter'}
          </button>
        </div>
      </div>
    </div>
  );
}
