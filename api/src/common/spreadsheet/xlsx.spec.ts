import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { toXlsx } from './xlsx';

const partOf = (workbook: Buffer, part: string) => {
  const path = join(mkdtempSync(join(tmpdir(), 'xlsx-')), 'classeur.xlsx');
  writeFileSync(path, workbook);
  return execFileSync('unzip', ['-p', path, part], { encoding: 'utf8' });
};

describe('toXlsx', () => {
  const workbook = toXlsx(
    'Revenus',
    ['Véhicule', 'Net'],
    [
      ['Corolla & <fils>', 1500],
      [null, -2],
    ],
  );

  it('produit une archive ZIP lisible', () => {
    expect(workbook.subarray(0, 2).toString()).toBe('PK');
    expect(partOf(workbook, 'xl/workbook.xml')).toContain('name="Revenus"');
  });

  it('garde les nombres en nombres et échappe les textes', () => {
    const sheet = partOf(workbook, 'xl/worksheets/sheet1.xml');
    expect(sheet).toContain('<c r="B2"><v>1500</v></c>');
    expect(sheet).toContain('<c r="B3"><v>-2</v></c>');
    expect(sheet).toContain('Corolla &amp; &lt;fils&gt;');
    expect(sheet).not.toContain('r="A3"');
  });

  it('nomme les colonnes au-delà de Z', () => {
    const wide = toXlsx(
      'Large',
      Array.from({ length: 28 }, (_, i) => `c${i}`),
      [],
    );
    expect(partOf(wide, 'xl/worksheets/sheet1.xml')).toContain('r="AB1"');
  });
});
