import { describe, it, expect, vi } from 'vitest';

vi.mock('@carpool/db', () => ({
  pool: {
    query: vi.fn().mockResolvedValue({ rows: [{ count: '42' }] }),
  },
}));

import { GET } from './route';

describe('GET /api/counter', () => {
  it('returns current count as number', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.count).toBe(42);
  });
});
