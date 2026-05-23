import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';
import { KycDetailView } from './components/KycDetailView';

type KycDetail = {
  id: string;
  userId: string;
  docType: 'permis' | 'cni' | 'passport';
  docFrontUrl: string;
  docBackUrl: string | null;
  selfieUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

export default async function KycDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const adminId = (session?.user as any)?.id ?? '';
  const detail = await adminFetch<KycDetail | null>(`/admin/kyc/${id}`, { adminId });
  if (!detail) notFound();
  if (detail.status !== 'pending') {
    redirect('/kyc');
  }

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold text-cp-cocoa mb-6">KYC #{detail.id.slice(0, 8)}</h1>
      <KycDetailView detail={detail} />
    </main>
  );
}
