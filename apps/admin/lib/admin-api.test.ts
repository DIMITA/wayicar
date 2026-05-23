import { describe, it, expect, vi, beforeEach } from 'vitest';
import { adminFetch } from './admin-api';

const fetchMock = vi.fn();
global.fetch = fetchMock as any;

beforeEach(() => {
  fetchMock.mockReset();
  process.env.API_BASE_URL = 'http://api.test';
  process.env.ADMIN_SERVICE_TOKEN = 'svc-token';
});

describe('adminFetch', () => {
  it('adds the X-Admin-Service-Token header', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ok: 1 }), { status: 200 }));
    await adminFetch('/admin/kyc', { adminId: 'admin-uuid' });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/admin/kyc',
      expect.objectContaining({
        headers: expect.objectContaining({
          'X-Admin-Service-Token': 'svc-token',
          'X-Admin-Id': 'admin-uuid',
        }),
      }),
    );
  });

  it('throws on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }));
    await expect(adminFetch('/admin/kyc', { adminId: 'a' })).rejects.toThrow(/401/);
  });

  it('parses JSON response on 200', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ items: [1, 2] }), { status: 200 }));
    const r = await adminFetch<{ items: number[] }>('/admin/kyc', { adminId: 'a' });
    expect(r.items).toEqual([1, 2]);
  });
});
