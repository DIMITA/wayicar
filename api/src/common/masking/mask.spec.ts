import { maskEmail, maskIp, maskPhone } from './mask';

describe('masquage (RM-11)', () => {
  it('masque le milieu du téléphone', () => {
    expect(maskPhone('+2290197124567')).toBe('+229 01 ** ** 45 67');
  });

  it("masque la partie locale de l'e-mail", () => {
    expect(maskEmail('claire@exemple.com')).toBe('c***@exemple.com');
  });

  it("masque les deux derniers octets d'une IPv4", () => {
    expect(maskIp('197.234.12.45')).toBe('197.234.*.*');
  });

  it('masque une IPv6 après les deux premiers groupes', () => {
    expect(maskIp('2001:db8:85a3::8a2e:370:7334')).toBe('2001:db8:*');
  });

  it('masque une IPv4 encapsulée dans une IPv6 comme une IPv4', () => {
    expect(maskIp('::ffff:197.234.12.45')).toBe('197.234.*.*');
    expect(maskIp('::FFFF:10.0.0.1')).toBe('10.0.*.*');
  });

  it('gère une valeur absente', () => {
    expect(maskIp(null)).toBeNull();
  });
});
