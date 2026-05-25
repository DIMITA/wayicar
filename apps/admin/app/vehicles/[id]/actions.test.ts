import { describe, it, expect, vi, beforeEach } from 'vitest';
import { approveVehicle, rejectVehicle } from './actions';
import { adminFetch } from '@/lib/admin-api';
import { auth } from '@/auth';

vi.mock('@/lib/admin-api');
vi.mock('@/auth', () => ({ auth: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const mockedFetch = adminFetch as unknown as ReturnType<typeof vi.fn>;
const mockedAuth = auth as unknown as ReturnType<typeof vi.fn>;

describe('vehicles actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAuth.mockResolvedValue({ user: { id: 'admin-1' } });
    mockedFetch.mockResolvedValue({});
  });

  it('approveVehicle calls /admin/vehicles/<id>/approve via adminFetch with PATCH', async () => {
    await approveVehicle('v-1');
    expect(mockedFetch).toHaveBeenCalledWith(
      '/admin/vehicles/v-1/approve',
      expect.objectContaining({ method: 'PATCH', adminId: 'admin-1' }),
    );
  });

  it('rejectVehicle requires a non-empty reason', async () => {
    await expect(rejectVehicle('v-1', '')).rejects.toThrow(/reason_required/);
    await expect(rejectVehicle('v-1', '   ')).rejects.toThrow(/reason_required/);
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it('rejectVehicle calls /admin/vehicles/<id>/reject with body', async () => {
    await rejectVehicle('v-1', 'Photos floues');
    expect(mockedFetch).toHaveBeenCalledWith(
      '/admin/vehicles/v-1/reject',
      expect.objectContaining({ method: 'PATCH', body: { reason: 'Photos floues' } }),
    );
  });
});
