import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@carpool/db', () => {
  const inserted: any[] = [];
  return {
    db: {
      insert: vi.fn().mockImplementation(() => ({
        values: vi.fn().mockImplementation((v) => ({
          onConflictDoNothing: vi.fn().mockImplementation(() => ({
            returning: vi.fn().mockImplementation(async () => {
              const existing = inserted.find((x) => x.phone === v.phone);
              if (existing) return [];
              inserted.push(v);
              return [{ id: `id-${inserted.length}` }];
            }),
          })),
        })),
      })),
    },
    waitlist: {},
    notifLog: {},
    _inserted: inserted,
  };
});

vi.mock('@/lib/twilio', () => ({
  sendWaitlistConfirmation: vi.fn().mockResolvedValue({ ok: true, channel: 'whatsapp', sid: 'SMtest' }),
}));

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': '127.0.0.1' }),
}));

import { submitWaitlist } from './waitlist';
import { _resetBucketsForTests } from '@/lib/rate-limit';

beforeEach(() => _resetBucketsForTests());

describe('submitWaitlist', () => {
  it('inserts new entry and triggers Twilio', async () => {
    const res = await submitWaitlist({
      phone: '+221 77 123 45 67',
      role: 'host',
      city: 'dakar',
      locale: 'fr',
    });
    expect(res.ok).toBe(true);
    expect(res.alreadyRegistered).toBe(false);
  });

  it('detects duplicates idempotently', async () => {
    await submitWaitlist({ phone: '+221 77 999 88 77', role: 'host', city: 'dakar', locale: 'fr' });
    const dup = await submitWaitlist({ phone: '+221779998877', role: 'host', city: 'dakar', locale: 'fr' });
    expect(dup.ok).toBe(true);
    expect(dup.alreadyRegistered).toBe(true);
  });

  it('rejects invalid phone', async () => {
    const r = await submitWaitlist({ phone: '123', role: 'host', city: 'dakar', locale: 'fr' });
    expect(r.ok).toBe(false);
    expect(r.error).toBe('invalid_phone');
  });

  it('rejects non-AOF phone', async () => {
    const r = await submitWaitlist({ phone: '+33 6 12 34 56 78', role: 'host', city: 'dakar', locale: 'fr' });
    expect(r.ok).toBe(false);
    expect(r.error).toBe('invalid_phone');
  });
});
