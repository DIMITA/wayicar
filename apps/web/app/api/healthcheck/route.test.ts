import { describe, it, expect } from 'vitest';
import { GET } from './route';

describe('GET /api/healthcheck', () => {
  it('returns 200 with ok=true', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });
});
