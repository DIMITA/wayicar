export interface OtpQuotaPolicy {
  cooldownSeconds: number;
  maxPerHour: number;
}

export interface OtpQuotaRefusal {
  reason: 'COOLDOWN' | 'HOURLY_LIMIT';
  /** Secondes avant qu'un nouveau code puisse être demandé (affiché par l'app). */
  retryAfterSeconds: number;
}

const HOUR_MS = 3_600_000;

/**
 * Plafond d'envoi d'une destination pour un usage (otp.resendCooldownSeconds,
 * otp.maxPerHourPerDestination). `issuedAt` : codes émis, dans n'importe quel ordre. null = autorisé.
 */
export function otpQuotaVerdict(
  issuedAt: Date[],
  now: Date,
  policy: OtpQuotaPolicy,
): OtpQuotaRefusal | null {
  const recent = issuedAt
    .map((date) => date.getTime())
    .filter((time) => time > now.getTime() - HOUR_MS)
    .sort((a, b) => a - b);
  const last = recent.at(-1);
  const cooldownEnd = last === undefined ? 0 : last + policy.cooldownSeconds * 1000;
  if (cooldownEnd > now.getTime()) {
    return { reason: 'COOLDOWN', retryAfterSeconds: secondsUntil(cooldownEnd, now) };
  }
  if (recent.length >= policy.maxPerHour) {
    const freedAt = recent[recent.length - policy.maxPerHour] + HOUR_MS;
    return { reason: 'HOURLY_LIMIT', retryAfterSeconds: secondsUntil(freedAt, now) };
  }
  return null;
}

const secondsUntil = (time: number, now: Date) =>
  Math.max(1, Math.ceil((time - now.getTime()) / 1000));
