'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { waitlist, notifLog } from '@/lib/schema';
import { normalizeAOFPhone } from '@/lib/phone';
import { sendWaitlistConfirmation } from '@/lib/twilio';
import { checkRateLimit } from '@/lib/rate-limit';

const Input = z.object({
  phone: z.string().min(1).max(32),
  role: z.enum(['host', 'guest', 'both']),
  city: z.enum(['cotonou', 'dakar', 'abidjan', 'other']),
  locale: z.enum(['fr', 'en']),
  utm: z
    .object({
      source: z.string().optional(),
      campaign: z.string().optional(),
      medium: z.string().optional(),
    })
    .optional(),
  honeypot: z.string().optional(),
});

export type SubmitInput = z.infer<typeof Input>;

export type SubmitResult =
  | { ok: true; alreadyRegistered: boolean; counter?: number }
  | { ok: false; error: 'invalid_input' | 'invalid_phone' | 'rate_limited' | 'server_error'; retryable?: boolean };

export async function submitWaitlist(raw: SubmitInput): Promise<SubmitResult> {
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const input = parsed.data;

  if (input.honeypot && input.honeypot.length > 0) {
    return { ok: true, alreadyRegistered: false };
  }

  const phone = normalizeAOFPhone(input.phone);
  if (!phone.ok) return { ok: false, error: 'invalid_phone' };

  const hdrs = await headers();
  const ip = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const rl = checkRateLimit(`waitlist:${ip}`);
  if (!rl.ok) return { ok: false, error: 'rate_limited' };

  try {
    const rows = await db
      .insert(waitlist)
      .values({
        phone: phone.e164,
        role: input.role,
        city: input.city,
        locale: input.locale,
        utmSource: input.utm?.source,
        utmCampaign: input.utm?.campaign,
        utmMedium: input.utm?.medium,
      })
      .onConflictDoNothing({ target: waitlist.phone })
      .returning({ id: waitlist.id });

    if (rows.length === 0) {
      return { ok: true, alreadyRegistered: true };
    }

    const waitlistId = rows[0].id;
    sendWaitlistConfirmation({ phone: phone.e164, locale: input.locale, city: input.city })
      .then(async (r) => {
        await db.insert(notifLog).values({
          waitlistId,
          channel: r.ok ? r.channel : 'whatsapp',
          status: r.ok ? 'sent' : 'failed',
          providerMsgid: r.ok ? r.sid : undefined,
          error: r.ok ? undefined : r.error,
        });
      })
      .catch(() => {});

    return { ok: true, alreadyRegistered: false };
  } catch (e) {
    console.error('[submitWaitlist]', e);
    return { ok: false, error: 'server_error', retryable: true };
  }
}
