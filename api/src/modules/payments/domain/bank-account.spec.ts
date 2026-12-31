import { normalizeIban } from './bank-account';

describe('IBAN d’un versement par virement (MFC-06E §4)', () => {
  it.each(['FR76 3000 6000 0112 3456 7890 189', 'de89370400440532013000'])('accepte %s', (raw) => {
    expect(normalizeIban(raw)).toBe(raw.replace(/ /g, '').toUpperCase());
  });

  it.each(['FR76 3000 6000 0112 3456 7890 188', 'BJ00', '+2290197000002', ''])(
    'refuse « %s »',
    (raw) => {
      expect(normalizeIban(raw)).toBeNull();
    },
  );
});
