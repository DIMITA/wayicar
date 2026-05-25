import Link from 'next/link';
import type { Route } from 'next';

export type VehicleTableRow = {
  id: string;
  make: string;
  model: string;
  year: number;
  dailyPriceFcfa: number;
  pickupAddress: string;
  hostName: string;
  thumbnailUrl: string | null;
  createdAt: string;
};

export function VehicleTable({ items }: { items: VehicleTableRow[] }) {
  if (!items.length) {
    return <p className="text-cp-cocoa-3 italic">Aucune annonce en attente.</p>;
  }
  return (
    <table className="w-full text-sm border-collapse">
      <thead>
        <tr className="text-left border-b border-[var(--cp-line)]">
          <th className="py-3 font-semibold">Photo</th>
          <th className="py-3 font-semibold">Véhicule</th>
          <th className="py-3 font-semibold">Host</th>
          <th className="py-3 font-semibold">Ville</th>
          <th className="py-3 font-semibold">Prix/j (FCFA)</th>
          <th className="py-3 font-semibold">Soumis le</th>
          <th className="py-3"></th>
        </tr>
      </thead>
      <tbody>
        {items.map((v) => (
          <tr key={v.id} className="border-b border-[var(--cp-line)] hover:bg-cp-cream-2">
            <td className="py-3">
              {v.thumbnailUrl ? (
                <img src={v.thumbnailUrl} alt="" className="w-14 h-14 rounded object-cover" />
              ) : (
                <div className="w-14 h-14 rounded bg-cp-cream-2" />
              )}
            </td>
            <td className="py-3">{`${v.make} ${v.model} ${v.year}`}</td>
            <td className="py-3">{v.hostName}</td>
            <td className="py-3 text-cp-cocoa-3">{v.pickupAddress}</td>
            <td className="py-3">{v.dailyPriceFcfa.toLocaleString('fr-FR')}</td>
            <td className="py-3 text-cp-cocoa-3">{new Date(v.createdAt).toLocaleDateString('fr-FR')}</td>
            <td className="py-3 text-right">
              <Link
                href={`/vehicles/${v.id}` as Route}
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
