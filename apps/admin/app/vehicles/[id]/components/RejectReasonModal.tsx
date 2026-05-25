'use client';

import { useState } from 'react';

const PRESETS = [
  'Photos floues ou inexploitables',
  'Annonce incomplète',
  'Plaque invalide ou non lisible',
  'Prix incohérent avec le marché',
  'Véhicule ne correspond pas aux photos',
];

export function RejectReasonModal({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (reason: string) => Promise<void> | void;
}) {
  const [preset, setPreset] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);

  const finalReason = preset === '__other__' ? other.trim() : (preset ?? '');
  const canSubmit = finalReason.length > 0 && !busy;

  const handleSubmit = async () => {
    setBusy(true);
    try { await onSubmit(finalReason); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-[var(--cp-line)]">
        <h2 className="text-lg font-semibold mb-4 text-cp-cocoa">Raison du refus</h2>
        <div className="space-y-2 mb-4">
          {PRESETS.map((p) => (
            <label key={p} className="flex items-start gap-2 cursor-pointer">
              <input
                type="radio"
                name="reject-reason"
                checked={preset === p}
                onChange={() => setPreset(p)}
              />
              <span className="text-sm">{p}</span>
            </label>
          ))}
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="radio"
              name="reject-reason"
              checked={preset === '__other__'}
              onChange={() => setPreset('__other__')}
            />
            <span className="text-sm">Autre</span>
          </label>
          {preset === '__other__' && (
            <textarea
              value={other}
              onChange={(e) => setOther(e.target.value)}
              maxLength={500}
              rows={3}
              className="w-full mt-2 p-2 border border-[var(--cp-line)] rounded text-sm"
              placeholder="Décris la raison (max 500 caractères)"
            />
          )}
        </div>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="rounded-full bg-transparent border border-[var(--cp-line-2)] text-cp-cocoa px-4 py-2 text-sm"
          >
            Annuler
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="rounded-full bg-cp-terra text-white px-6 py-2 text-sm disabled:opacity-50"
          >
            {busy ? '…' : 'Refuser'}
          </button>
        </div>
      </div>
    </div>
  );
}
