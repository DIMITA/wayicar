import { describe, it, expect, vi, beforeEach } from 'vitest';

const createMock = vi.fn();
vi.mock('twilio', () => ({
  default: () => ({ messages: { create: createMock } }),
}));

import { sendWaitlistConfirmation } from './twilio';

beforeEach(() => {
  createMock.mockReset();
  process.env.TWILIO_ACCOUNT_SID = 'ACtest';
  process.env.TWILIO_AUTH_TOKEN = 'tok';
  process.env.TWILIO_WHATSAPP_FROM = 'whatsapp:+14155238886';
  process.env.TWILIO_SMS_FROM = '+1234567890';
});

describe('sendWaitlistConfirmation', () => {
  it('sends a WhatsApp message in French and returns whatsapp channel', async () => {
    createMock.mockResolvedValueOnce({ sid: 'SMx1' });
    const r = await sendWaitlistConfirmation({ phone: '+221771234567', locale: 'fr', city: 'dakar' });
    expect(createMock).toHaveBeenCalledOnce();
    const call = createMock.mock.calls[0][0];
    expect(call.from).toBe('whatsapp:+14155238886');
    expect(call.to).toBe('whatsapp:+221771234567');
    expect(call.body).toContain('liste d\'attente');
    expect(r).toEqual({ ok: true, channel: 'whatsapp', sid: 'SMx1' });
  });

  it('falls back to SMS on WhatsApp failure', async () => {
    createMock
      .mockRejectedValueOnce(new Error('63016 — recipient not opted-in'))
      .mockResolvedValueOnce({ sid: 'SMy2' });
    const r = await sendWaitlistConfirmation({ phone: '+221771234567', locale: 'fr', city: 'dakar' });
    expect(createMock).toHaveBeenCalledTimes(2);
    expect(createMock.mock.calls[1][0].from).toBe('+1234567890');
    expect(r).toEqual({ ok: true, channel: 'sms', sid: 'SMy2' });
  });

  it('returns ok=false if both fail', async () => {
    createMock.mockRejectedValue(new Error('network down'));
    const r = await sendWaitlistConfirmation({ phone: '+221771234567', locale: 'fr', city: 'dakar' });
    expect(r.ok).toBe(false);
  });
});
