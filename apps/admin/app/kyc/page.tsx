import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';
import { KycTable } from './components/KycTable';

type KycRow = {
  id: string;
  userId: string;
  docType: 'permis' | 'cni' | 'passport';
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

export default async function KycListPage() {
  const session = await auth();
  const adminId = (session?.user as any)?.id ?? '';
  const items = await adminFetch<KycRow[]>('/admin/kyc?status=pending', { adminId });

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      <header className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-6">
          <h1 className="text-2xl font-semibold text-cp-cocoa">KYC en attente ({items.length})</h1>
          <nav className="flex gap-4 text-sm text-cp-cocoa-3">
            <a href="/kyc" className="text-cp-cocoa font-semibold">KYC</a>
            <a href="/vehicles" className="hover:text-cp-cocoa">Véhicules</a>
          </nav>
        </div>
        <span className="text-sm text-cp-cocoa-3">{session?.user?.email}</span>
      </header>
      <KycTable items={items} />
    </main>
  );
}
