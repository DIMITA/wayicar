'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';

export async function approveVehicle(vehicleId: string): Promise<{ ok: true }> {
  const session = await auth();
  const adminId = (session?.user as any)?.id;
  if (!adminId) throw new Error('not_authenticated');

  await adminFetch(`/admin/vehicles/${vehicleId}/approve`, { adminId, method: 'PATCH' });
  revalidatePath('/vehicles');
  revalidatePath(`/vehicles/${vehicleId}`);
  return { ok: true };
}

export async function rejectVehicle(vehicleId: string, reason: string): Promise<{ ok: true }> {
  const session = await auth();
  const adminId = (session?.user as any)?.id;
  if (!adminId) throw new Error('not_authenticated');
  if (!reason || reason.trim().length === 0) throw new Error('reason_required');

  await adminFetch(`/admin/vehicles/${vehicleId}/reject`, { adminId, method: 'PATCH', body: { reason } });
  revalidatePath('/vehicles');
  revalidatePath(`/vehicles/${vehicleId}`);
  return { ok: true };
}
