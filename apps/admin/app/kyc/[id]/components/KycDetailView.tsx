'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import { approveKyc } from '../actions';
import { RejectReasonModal } from './RejectReasonModal';
import { useRouter } from 'next/navigation';

type Detail = {
  id: string; userId: string; docType: string;
  docFrontUrl: string; docBackUrl: string | null; selfieUrl: string;
  status: string; createdAt: string;
};

export function KycDetailView({ detail }: { detail: Detail }) {
  const router = useRouter();
  const [showReject, setShowReject] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onApprove = () => {
    startTransition(async () => {
      setError(null);
      try {
        await approveKyc(detail.id);
        router.push('/kyc');
      } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Erreur inconnue'); }
    });
  };

  return (
    <div className="grid md:grid-cols-3 gap-8">
      <div className="md:col-span-2 space-y-4">
        <div>
          <h2 className="text-sm uppercase tracking-wider text-cp-cocoa-3 font-mono mb-2">Document recto</h2>
          <div className="relative aspect-[3/2] bg-cp-cream-2 rounded-cp-lg overflow-hidden">
            <Image src={detail.docFrontUrl} alt="Document recto" fill style={{ objectFit: 'contain' }} sizes="800px" />
          </div>
        </div>
        {detail.docBackUrl && (
          <div>
            <h2 className="text-sm uppercase tracking-wider text-cp-cocoa-3 font-mono mb-2">Document verso</h2>
            <div className="relative aspect-[3/2] bg-cp-cream-2 rounded-cp-lg overflow-hidden">
              <Image src={detail.docBackUrl} alt="Document verso" fill style={{ objectFit: 'contain' }} sizes="800px" />
            </div>
          </div>
        )}
        <div>
          <h2 className="text-sm uppercase tracking-wider text-cp-cocoa-3 font-mono mb-2">Selfie</h2>
          <div className="relative aspect-square max-w-md bg-cp-cream-2 rounded-cp-lg overflow-hidden">
            <Image src={detail.selfieUrl} alt="Selfie" fill style={{ objectFit: 'cover' }} sizes="500px" />
          </div>
        </div>
      </div>
      <aside className="space-y-3">
        <p className="text-sm"><span className="font-semibold">Type :</span> {detail.docType}</p>
        <p className="text-sm"><span className="font-semibold">Soumise :</span> {new Date(detail.createdAt).toLocaleString('fr-FR')}</p>
        <p className="text-sm"><span className="font-semibold">User ID :</span> <span className="font-mono">{detail.userId.slice(0, 8)}</span></p>
        <div className="pt-4 space-y-2">
          <button type="button" onClick={onApprove} disabled={pending}
                  className="w-full rounded-full bg-cp-ok text-white py-2 font-semibold disabled:opacity-50">
            {pending ? 'Approbation…' : '✓ Approuver'}
          </button>
          <button type="button" onClick={() => setShowReject(true)} disabled={pending}
                  className="w-full rounded-full bg-cp-bad text-white py-2 font-semibold disabled:opacity-50">
            ✗ Rejeter
          </button>
          {error && <p className="text-sm text-cp-bad">{error}</p>}
        </div>
      </aside>
      {showReject && <RejectReasonModal kycId={detail.id} onClose={() => setShowReject(false)} />}
    </div>
  );
}
