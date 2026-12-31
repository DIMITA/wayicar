import { cellOf, PLATFORM_REPORTS, totalOf, PlatformReport } from './platform-reports';

describe('rapports de la plateforme', () => {
  it('additionne une colonne qui existe', () => {
    for (const { total, columns } of Object.values(PLATFORM_REPORTS)) {
      if (total) expect(columns).toContain(total);
    }
    const definition = PLATFORM_REPORTS[PlatformReport.Taxes];
    expect(
      totalOf(definition, [
        ['F1', 'X', 500, ''],
        ['F2', 'X', 700, ''],
      ]),
    ).toEqual([
      ['Lignes', 2],
      ['Somme : Montant', 1200],
    ]);
  });

  it('ne sort jamais de coordonnées', () => {
    for (const { sql } of Object.values(PLATFORM_REPORTS)) {
      expect(sql).not.toMatch(/phone|email|address/i);
    }
  });

  it('lit les grands entiers rendus en texte par PostgreSQL, pas les autres textes', () => {
    expect(cellOf('1200')).toBe(1200);
    expect(cellOf('WAY-12')).toBe('WAY-12');
    expect(cellOf('2026-01')).toBe('2026-01');
  });
});
