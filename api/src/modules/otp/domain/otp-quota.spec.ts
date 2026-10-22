import { otpQuotaVerdict } from './otp-quota';

const now = new Date('2026-11-02T10:00:00Z');
const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);
const policy = { cooldownSeconds: 60, maxPerHour: 5 };

describe('otpQuotaVerdict : délai entre deux codes et plafond horaire, avec le temps à attendre', () => {
  it('autorise un premier code, ou un code après le délai', () => {
    expect(otpQuotaVerdict([], now, policy)).toBeNull();
    expect(otpQuotaVerdict([ago(61)], now, policy)).toBeNull();
  });

  it('délai entre deux codes : attendre la fin du délai', () => {
    expect(otpQuotaVerdict([ago(20)], now, policy)).toEqual({
      reason: 'COOLDOWN',
      retryAfterSeconds: 40,
    });
  });

  it('plafond horaire : attendre que le plus ancien code de l’heure sorte de la fenêtre', () => {
    const issued = [ago(3000), ago(2400), ago(1800), ago(1200), ago(600)];
    expect(otpQuotaVerdict(issued, now, policy)).toEqual({
      reason: 'HOURLY_LIMIT',
      retryAfterSeconds: 600,
    });
  });

  it('arrondit à la seconde supérieure, jamais moins d’une seconde', () => {
    expect(otpQuotaVerdict([new Date(now.getTime() - 59_500)], now, policy)).toEqual({
      reason: 'COOLDOWN',
      retryAfterSeconds: 1,
    });
  });
});
