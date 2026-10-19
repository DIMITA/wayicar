import { OtpChallenge, OtpVerification } from './otp-challenge';

const issuedAt = new Date('2026-10-19T10:00:00Z');
const minutes = (n: number) => new Date(issuedAt.getTime() + n * 60_000);

function issue() {
  return OtpChallenge.issue({
    code: '123456',
    issuedAt,
    ttlMinutes: 10,
    maxAttempts: 5,
  });
}

describe('OtpChallenge', () => {
  it('génère un code à 6 chiffres', () => {
    expect(OtpChallenge.generateCode()).toMatch(/^\d{6}$/);
  });

  it('ne conserve jamais le code en clair', () => {
    const challenge = issue();
    expect(JSON.stringify(challenge.snapshot())).not.toContain('123456');
  });

  it('valide le bon code avant expiration', () => {
    const challenge = issue();
    expect(challenge.verify('123456', minutes(5))).toBe(OtpVerification.Valid);
    expect(challenge.snapshot().status).toBe('USED');
  });

  it('refuse un code déjà utilisé', () => {
    const challenge = issue();
    challenge.verify('123456', minutes(1));
    expect(challenge.verify('123456', minutes(2))).toBe(OtpVerification.Used);
  });

  it('refuse un code expiré', () => {
    const challenge = issue();
    expect(challenge.verify('123456', minutes(11))).toBe(OtpVerification.Expired);
    expect(challenge.snapshot().status).toBe('EXPIRED');
  });

  it('incrémente les tentatives sur un mauvais code', () => {
    const challenge = issue();
    expect(challenge.verify('000000', minutes(1))).toBe(OtpVerification.Invalid);
    expect(challenge.snapshot().attempts).toBe(1);
  });

  it('invalide le code après le nombre maximal de tentatives', () => {
    const challenge = issue();
    for (let i = 0; i < 4; i++) challenge.verify('000000', minutes(1));
    expect(challenge.verify('000000', minutes(1))).toBe(OtpVerification.TooManyAttempts);
    expect(challenge.verify('123456', minutes(1))).toBe(OtpVerification.TooManyAttempts);
    expect(challenge.snapshot().status).toBe('INVALIDATED');
  });

  it('peut être reconstitué depuis un instantané', () => {
    const restored = OtpChallenge.restore(issue().snapshot());
    expect(restored.verify('123456', minutes(1))).toBe(OtpVerification.Valid);
  });
});
