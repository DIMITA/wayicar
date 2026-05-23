'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';

export async function approveKyc(kycId: string): Promise<{ ok: true }> {
  const session = await auth();
  const adminId = (session?.user as any)?.id;
  if (!adminId) throw new Error('not_authenticated');

  await adminFetch(`/admin/kyc/${kycId}/approve`, { adminId, method: 'PATCH' });
  revalidatePath('/kyc');
  return { ok: true };
}

export async function rejectKyc(kycId: string, reason: string): Promise<{ ok: true }> {
  const session = await auth();
  const adminId = (session?.user as any)?.id;
  if (!adminId) throw new Error('not_authenticated');
  if (!reason || reason.trim().length === 0) throw new Error('reason_required');

  await adminFetch(`/admin/kyc/${kycId}/reject`, { adminId, method: 'PATCH', body: { reason } });
  revalidatePath('/kyc');
  return { ok: true };
}
