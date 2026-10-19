import { normalizePhone } from './phone-number';

const UEMOA = ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG'];

describe('normalizePhone', () => {
  it('normalise un numéro béninois à 10 chiffres en E.164', () => {
    expect(normalizePhone('+229 01 97 12 34 56', UEMOA)).toBe('+2290197123456');
  });

  it('accepte un numéro sénégalais', () => {
    expect(normalizePhone('+221 77 123 45 67', UEMOA)).toBe('+221771234567');
  });

  it('accepte un numéro ivoirien', () => {
    expect(normalizePhone('+225 07 07 12 34 56', UEMOA)).toBe('+2250707123456');
  });

  it("refuse un numéro d'un pays hors de la liste autorisée", () => {
    expect(normalizePhone('+33 6 12 34 56 78', UEMOA)).toBeNull();
  });

  it('refuse un numéro sans indicatif international', () => {
    expect(normalizePhone('0197123456', UEMOA)).toBeNull();
  });

  it('refuse un numéro invalide pour son pays', () => {
    expect(normalizePhone('+229 12', UEMOA)).toBeNull();
  });

  it('respecte la liste de pays passée en paramètre', () => {
    expect(normalizePhone('+221 77 123 45 67', ['BJ'])).toBeNull();
  });
});
