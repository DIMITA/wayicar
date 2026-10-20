import {
  amendmentChanges,
  assertContractData,
  contractVariables,
  amendmentVariables,
} from './contract-data';
import { sampleContractData } from './contract-data.spec-helper';
import { ruleCode } from './rule-code.spec-helper';

describe('Données intégrées au contrat (MFC-07A §4, RG-DOC-01)', () => {
  it('accepte des données complètes et cohérentes', () => {
    expect(ruleCode(() => assertContractData(sampleContractData()))).toBeNull();
  });

  it('refuse des données obligatoires manquantes, en les listant (MFC-07A §8)', () => {
    const data = sampleContractData();
    data.renter.drivingLicence = null;
    data.owner.identityDocument = null;
    data.vehicle.plateNumber = '';
    let details: unknown;
    try {
      assertContractData(data);
    } catch (error) {
      details = (error as { details: unknown }).details;
    }
    expect(details).toEqual({
      missing: ['renter.drivingLicence', 'owner.identityDocument', 'vehicle.plateNumber'],
    });
  });

  it('refuse des montants incohérents avec la réservation (MFC-07A §8)', () => {
    const data = sampleContractData();
    data.price.totalAmount = 170_000;
    expect(ruleCode(() => assertContractData(data))).toBe('CONTRACT_DATA_INCONSISTENT');
  });

  it('refuse une période incohérente', () => {
    const data = sampleContractData();
    data.period.endAt = data.period.startAt;
    expect(ruleCode(() => assertContractData(data))).toBe('CONTRACT_DATA_INCONSISTENT');
  });
});

describe('Variables du modèle (MFC-07F « clauses dynamiques »)', () => {
  const variables = contractVariables(sampleContractData(), {
    number: 'CT-7K3M9QXA',
    version: 2,
    generatedAt: new Date('2026-10-30T10:15:00Z'),
  });

  it('identifie les parties sans exposer leurs numéros de pièce complets', () => {
    expect(variables['renter.fullName']).toBe('Awa Koné');
    expect(variables['renter.identityDocument']).toBe(
      'Carte nationale d’identité (BJ) n° se terminant par 1234',
    );
    expect(variables['renter.drivingLicence']).toBe(
      'Permis de conduire n° se terminant par 5678, catégorie(s) B, valable jusqu’au 31/01/2030',
    );
    expect(variables['owner.identityDocument']).toBe('Passeport (BJ) n° se terminant par 9876');
  });

  it('formate dates locales et montants en FCFA', () => {
    expect(variables['period.start']).toBe('02/11/2026 à 09:00');
    expect(variables['period.end']).toBe('04/11/2026 à 09:00');
    expect(variables['price.total']).toBe('175\u00a0000\u00a0FCFA');
    expect(variables['price.deposit']).toBe('100\u00a0000\u00a0FCFA');
    expect(variables['price.extraKm']).toBe('150\u00a0FCFA par km au-delà de 400 km inclus');
    expect(variables['contract.generatedAt']).toBe('30/10/2026 à 11:15');
    expect(variables['contract.version']).toBe('2');
  });

  it('décrit véhicule, options et politique d’annulation', () => {
    expect(variables['vehicle.description']).toBe('Toyota Corolla (2019), couleur Gris');
    expect(variables['vehicle.location']).toBe('Fidjrossè, Cotonou — Rue 12.345, maison bleue');
    expect(variables['booking.options']).toBe('Siège enfant (5\u00a0000\u00a0FCFA)');
    expect(variables['cancellation.policy']).toBe('Modérée');
    expect(variables['cancellation.rules']).toBe(
      '100 % de la location remboursés pour une annulation au moins 120 h avant le départ ; 50 % au moins 24 h avant ; aucun remboursement en deçà.',
    );
    expect(variables['owner.rules']).toBe('Non-fumeur.');
  });

  it('valeurs par défaut lisibles quand une donnée facultative manque', () => {
    const data = sampleContractData({ options: [], ownerRules: null });
    data.price.includedKm = null;
    const vars = contractVariables(data, { number: 'CT-X', version: 1, generatedAt: new Date() });
    expect(vars['booking.options']).toBe('Aucune');
    expect(vars['owner.rules']).toBe('Aucune règle particulière');
    expect(vars['price.extraKm']).toBe('Kilométrage illimité');
  });
});

describe('Avenant : comparaison avec les conditions signées (MFC-07C §3)', () => {
  const previous = sampleContractData();
  const current = sampleContractData({
    period: { startAt: previous.period.startAt, endAt: '2026-11-05T08:00:00.000Z', days: 3 },
  });
  current.price = {
    ...previous.price,
    rentalAmount: 105_000,
    subtotal: 110_000,
    totalAmount: 210_000,
  };

  it('liste uniquement ce qui change', () => {
    expect(amendmentChanges(previous, current)).toEqual([
      {
        field: 'period.end',
        label: 'Fin de location',
        before: '04/11/2026 à 09:00',
        after: '05/11/2026 à 09:00',
      },
      { field: 'period.days', label: 'Durée', before: '2 jour(s)', after: '3 jour(s)' },
      {
        field: 'price.rental',
        label: 'Montant de la location',
        before: '70\u00a0000\u00a0FCFA',
        after: '105\u00a0000\u00a0FCFA',
      },
      {
        field: 'price.total',
        label: 'Total payé par le locataire',
        before: '175\u00a0000\u00a0FCFA',
        after: '210\u00a0000\u00a0FCFA',
      },
    ]);
  });

  it('expose les variables de l’avenant', () => {
    const vars = amendmentVariables(
      { sequence: 1, kind: 'EXTENSION', note: null, previous, current },
      { number: 'CT-7K3M9QXA-A1', version: 1, generatedAt: new Date('2026-11-03T10:00:00Z') },
      'CT-7K3M9QXA',
    );
    expect(vars['amendment.number']).toBe('1');
    expect(vars['amendment.reason']).toBe('Prolongation de la location');
    expect(vars['amendment.changes']).toContain(
      'Fin de location : 04/11/2026 à 09:00 → 05/11/2026 à 09:00',
    );
    expect(vars['contract.number']).toBe('CT-7K3M9QXA');
    expect(vars['document.number']).toBe('CT-7K3M9QXA-A1');
    expect(vars['amendment.note']).toBe('Aucune');
    expect(vars['period.end']).toBe('05/11/2026 à 09:00');
  });
});
