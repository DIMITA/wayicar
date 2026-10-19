import { formatXof } from './xof';

describe('formatXof', () => {
  it('sépare les milliers et ajoute FCFA avec des espaces insécables', () => {
    expect(formatXof(35_000)).toBe('35 000 FCFA');
    expect(formatXof(1_250_000)).toBe('1 250 000 FCFA');
  });

  it('formate les petits montants sans séparateur', () => {
    expect(formatXof(500)).toBe('500 FCFA');
  });
});
