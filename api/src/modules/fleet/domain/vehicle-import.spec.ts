import { importRows } from './vehicle-import';

describe('import de véhicules (WF-36)', () => {
  it('lit les titres français et convertit les nombres', () => {
    expect(
      importRows(
        'Marque;Modèle;Année;Immatriculation;Énergie;Boîte;Places;Ville\nToyota;Yaris;2020;AB 1234 RB;Essence;Manuelle;5;Cotonou',
      ),
    ).toEqual([
      {
        line: 2,
        values: {
          brand: 'Toyota',
          model: 'Yaris',
          year: 2020,
          plateNumber: 'AB 1234 RB',
          energy: 'PETROL',
          transmission: 'MANUAL',
          seats: 5,
          city: 'Cotonou',
        },
      },
    ]);
  });

  it('ignore les cases vides et laisse un nombre illisible à la validation', () => {
    const [{ values }] = importRows(
      'marque;modele;annee;immatriculation;places\nKia;Rio;deux mille;AB1;',
    );
    expect(values).toEqual({
      brand: 'Kia',
      model: 'Rio',
      year: 'deux mille',
      plateNumber: 'AB1',
    });
  });

  it('refuse un fichier sans les colonnes obligatoires ou trop long', () => {
    expect(() => importRows('marque;modele\nKia;Rio')).toThrow('IMPORT_COLUMNS_MISSING');
    const rows = Array.from({ length: 201 }, () => 'Kia;Rio;2020;AB1').join('\n');
    expect(() => importRows(`marque;modele;annee;immatriculation\n${rows}`)).toThrow(
      'IMPORT_TOO_LONG',
    );
  });
});
