import Link from 'next/link';
import type { Route } from 'next';

type Row = { id: string; docType: 'permis' | 'cni' | 'passport'; status: string; createdAt: string };

export function KycTable({ items }: { items: Row[] }) {
  if (!items.length) {
    return <p className="text-cp-cocoa-3 italic">Aucune soumission en attente.</p>;
  }
  return (
    <table className="w-full text-sm border-collapse">
      <thead>
        <tr className="text-left border-b border-[var(--cp-line)]">
          <th className="py-3 font-semibold">ID</th>
          <th className="py-3 font-semibold">Document</th>
          <th className="py-3 font-semibold">Soumis le</th>
          <th className="py-3"></th>
        </tr>
      </thead>
      <tbody>
        {items.map((r) => (
          <tr key={r.id} className="border-b border-[var(--cp-line)] hover:bg-cp-cream-2">
            <td className="py-3 font-mono text-xs">{r.id.slice(0, 8)}</td>
            <td className="py-3">{r.docType}</td>
            <td className="py-3 text-cp-cocoa-3">{new Date(r.createdAt).toLocaleString('fr-FR')}</td>
            <td className="py-3 text-right">
              <Link
                href={`/kyc/${r.id}` as Route}
                className="rounded-full bg-cp-cocoa text-cp-cream px-3 py-1 text-xs"
              >
                Examiner
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
