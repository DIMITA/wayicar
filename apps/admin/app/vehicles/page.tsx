import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';
import { VehicleTable, VehicleTableRow } from './components/VehicleTable';

// What the API actually returns from /admin/vehicles?status=pending.
type AdminVehicleRow = {
  id: string;
  hostUserId: string;
  make: string;
  model: string;
  year: number;
  dailyPriceFcfa: number;
  pickupAddress: string;
  createdAt: string;
};

export default async function VehiclesListPage() {
  const session = await auth();
  const adminId = (session?.user as any)?.id ?? '';
  const apiRows = await adminFetch<AdminVehicleRow[]>('/admin/vehicles?status=pending', { adminId });

  // The API row doesn't include hostName or thumbnailUrl yet — the admin list
  // can render those once the API enriches the response (a future ergonomic
  // improvement, but not required for Sprint 2A).
  const items: VehicleTableRow[] = apiRows.map((v) => ({
    id: v.id,
    make: v.make,
    model: v.model,
    year: v.year,
    dailyPriceFcfa: v.dailyPriceFcfa,
    pickupAddress: v.pickupAddress,
    hostName: v.hostUserId.slice(0, 8),  // fallback until backend enriches with name
    thumbnailUrl: null,
    createdAt: v.createdAt,
  }));

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      <header className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-6">
          <h1 className="text-2xl font-semibold text-cp-cocoa">Véhicules en attente ({items.length})</h1>
          <nav className="flex gap-4 text-sm text-cp-cocoa-3">
            <a href="/kyc" className="hover:text-cp-cocoa">KYC</a>
            <a href="/vehicles" className="text-cp-cocoa font-semibold">Véhicules</a>
          </nav>
        </div>
        <span className="text-sm text-cp-cocoa-3">{session?.user?.email}</span>
      </header>
      <VehicleTable items={items} />
    </main>
  );
}
