import { csvCell, toCsv } from './csv';

describe('csvCell', () => {
  it('neutralise les formules de tableur (injection CSV)', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('-10')).toBe("'-10");
  });

  it('laisse les nombres négatifs tels quels', () => {
    expect(csvCell(-10)).toBe('-10');
  });

  it('entoure de guillemets les séparateurs', () => {
    expect(csvCell('a;b "c"')).toBe('"a;b ""c"""');
  });

  it('écrit les dates en ISO et null vide', () => {
    expect(csvCell(new Date('2026-01-02T03:04:05Z'))).toBe('2026-01-02T03:04:05.000Z');
    expect(csvCell(null)).toBe('');
  });
});

describe('toCsv', () => {
  it('sépare par des points-virgules, une ligne par entrée', () => {
    expect(toCsv(['a', 'b'], [[1, 'x']])).toBe('a;b\n1;x\n');
  });
});
