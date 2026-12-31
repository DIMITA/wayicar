import { parseCsv } from './parse-csv';

describe('parseCsv', () => {
  it('lit le point-virgule ou la virgule, les guillemets et la marque UTF-8', () => {
    expect(parseCsv('\uFEFFmarque;modele\r\nToyota;"Yaris; ""XL"""\r\n\r\n')).toEqual([
      ['marque', 'modele'],
      ['Toyota', 'Yaris; "XL"'],
    ]);
    expect(parseCsv('a,b\n1,"2\n3"')).toEqual([
      ['a', 'b'],
      ['1', '2\n3'],
    ]);
  });

  it('rend une liste vide pour un fichier vide', () => {
    expect(parseCsv('')).toEqual([]);
  });
});
