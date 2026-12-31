import { fromBase32, matchingStep, otpauthUri, toBase32, totp } from './totp';

const SECRET = Buffer.from('12345678901234567890');

describe('TOTP (RFC 6238)', () => {
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1234567890, '005924'],
  ])('à %d s : %s', (seconds, code) => {
    expect(totp(SECRET, Math.floor(seconds / 30))).toBe(code);
  });

  it('accepte une fenêtre de 30 s avant et après, jamais un code déjà utilisé', () => {
    const now = new Date(1111111109_000);
    const step = Math.floor(1111111109 / 30);
    expect(matchingStep(SECRET, totp(SECRET, step), now, null)).toBe(step);
    expect(matchingStep(SECRET, totp(SECRET, step - 1), now, null)).toBe(step - 1);
    expect(matchingStep(SECRET, totp(SECRET, step - 2), now, null)).toBeNull();
    expect(matchingStep(SECRET, totp(SECRET, step), now, step)).toBeNull();
    expect(matchingStep(SECRET, 'abc', now, null)).toBeNull();
  });

  it('écrit le secret en base32 pour les applications de codes', () => {
    expect(toBase32(SECRET)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(fromBase32(toBase32(SECRET))).toEqual(SECRET);
    expect(otpauthUri(SECRET, 'a@b.co')).toBe(
      'otpauth://totp/Wayicar:a%40b.co?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Wayicar',
    );
  });
});
