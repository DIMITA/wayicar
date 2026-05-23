import Twilio from 'twilio';

let cached: ReturnType<typeof Twilio> | null = null;
function client() {
  if (cached) return cached;
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) throw new Error('Twilio credentials missing');
  cached = Twilio(sid, token);
  return cached;
}

type Input = { phone: string; locale: 'fr' | 'en'; city: string };
type Output =
  | { ok: true; channel: 'whatsapp' | 'sms'; sid: string }
  | { ok: false; channel: 'whatsapp' | 'sms' | 'both'; error: string };

function body(locale: 'fr' | 'en', city: string): string {
  const cityLabel =
    city === 'cotonou' ? 'Cotonou' :
    city === 'dakar' ? 'Dakar' :
    city === 'abidjan' ? 'Abidjan' : '';
  if (locale === 'fr') {
    return `Bonjour ! 🎉 Vous êtes sur la liste d'attente carPool${cityLabel ? ` à ${cityLabel}` : ''}.\nOn vous contacte sur ce numéro dès l'ouverture.\n— L'équipe carPool`;
  }
  return `Hello! 🎉 You're on the carPool waitlist${cityLabel ? ` for ${cityLabel}` : ''}.\nWe'll reach out on this number at launch.\n— The carPool team`;
}

export async function sendWaitlistConfirmation({ phone, locale, city }: Input): Promise<Output> {
  const msg = body(locale, city);
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const smsFrom = process.env.TWILIO_SMS_FROM;
  if (!from || !smsFrom) return { ok: false, channel: 'both', error: 'twilio config missing' };

  // 1) try WhatsApp
  try {
    const r = await client().messages.create({ from, to: `whatsapp:${phone}`, body: msg });
    return { ok: true, channel: 'whatsapp', sid: r.sid };
  } catch (waErr: unknown) {
    // 2) fallback SMS
    try {
      const r = await client().messages.create({ from: smsFrom, to: phone, body: msg });
      return { ok: true, channel: 'sms', sid: r.sid };
    } catch (smsErr: unknown) {
      return {
        ok: false,
        channel: 'both',
        error: `wa=${(waErr as Error).message} sms=${(smsErr as Error).message}`,
      };
    }
  }
}
