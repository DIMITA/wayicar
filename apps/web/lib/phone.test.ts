import { describe, it, expect } from 'vitest';
import { normalizeAOFPhone } from './phone';

describe('normalizeAOFPhone', () => {
  it('normalizes SN number with spaces', () => {
    const r = normalizeAOFPhone('+221 77 123 45 67');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.e164).toBe('+221771234567');
  });

  it('normalizes CI number without country code if defaultCountry provided', () => {
    const r = normalizeAOFPhone('07 12 34 56 78', 'CI');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.e164).toBe('+2250712345678');
  });

  it('rejects non-AOF numbers', () => {
    const r = normalizeAOFPhone('+33 6 12 34 56 78');
    expect(r.ok).toBe(false);
  });

  it('rejects malformed input', () => {
    const r = normalizeAOFPhone('not a number');
    expect(r.ok).toBe(false);
  });
});
