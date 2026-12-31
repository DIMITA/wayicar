import { amendmentVariables, contractVariables } from './contract-data';
import { sampleContractData } from './contract-data.spec-helper';
import { contractLanguage } from './contract-wording';

const meta = { number: 'CT-7K3M9QXA', version: 1, generatedAt: new Date('2026-10-30T10:15:00Z') };

describe('Contrats en plusieurs langues (MFC-07A « selon le pays et la langue »)', () => {
  it.each([
    ['en', 'en', 'en'],
    ['en', 'fr', 'fr'],
    ['fr', 'en', 'fr'],
    ['fr', 'fr', 'fr'],
    ['pt', 'pt', 'fr'],
  ])('locataire %s, propriétaire %s : contrat en %s', (renter, owner, expected) => {
    expect(contractLanguage({ renter, owner }, 'fr')).toBe(expected);
  });

  it('rédige les données de la réservation en anglais', () => {
    const variables = contractVariables(sampleContractData(), meta, 'en');
    expect(variables['renter.identityDocument']).toBe(
      'National identity card (BJ) number ending in 1234',
    );
    expect(variables['period.start']).toBe('02/11/2026 at 09:00');
    expect(variables['booking.options']).toBe('Child seat (5\u00a0000\u00a0FCFA)');
    expect(variables['cancellation.rules']).toBe(
      '100% of the rental refunded when cancelled at least 120 h before departure ; 50% at least 24 h before ; no refund after that.',
    );
  });

  it('compare les conditions d’un avenant en anglais', () => {
    const previous = sampleContractData();
    const current = sampleContractData({ period: { ...previous.period, days: 3 } });
    const amendment = { sequence: 1, kind: 'EXTENSION' as const, note: null, previous, current };
    const variables = amendmentVariables(amendment, meta, 'CT-7K3M9QXA', 'en');
    expect(variables['amendment.reason']).toBe('Extension of the rental');
    expect(variables['amendment.changes']).toBe('• Duration: 2 day(s) → 3 day(s)');
  });
});
