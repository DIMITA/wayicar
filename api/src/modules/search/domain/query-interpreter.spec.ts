import { interpretQuery } from './query-interpreter';

const CATALOG = {
  cities: ['Cotonou', 'Abomey-Calavi', 'Porto-Novo'],
  models: { Toyota: ['Corolla', 'RAV4'], Peugeot: ['208'] },
  categories: ['ECONOMY', 'SUV', 'PICKUP', 'SEDAN'],
  equipment: ['AIR_CONDITIONING', 'GPS'],
};
const read = (text: string) => interpretQuery(text, CATALOG).criteria;

describe('recherche en langage courant (MFC-15)', () => {
  it.each([
    [
      'un SUV automatique à Cotonou à moins de 40 000 FCFA',
      { categories: ['SUV'], transmissions: ['AUTOMATIC'], city: 'Cotonou', maxPrice: 40_000 },
    ],
    [
      '4x4 climatisé calavi 7 places',
      { categories: ['SUV'], equipment: ['AIR_CONDITIONING'], city: 'Abomey-Calavi', minSeats: 7 },
    ],
    [
      'toyota corolla diesel avec livraison',
      { brand: 'Toyota', model: 'Corolla', energies: ['DIESEL'], delivery: true },
    ],
    [
      'rav4 entre 30000 et 50 000',
      { brand: 'Toyota', model: 'RAV4', minPrice: 30_000, maxPrice: 50_000 },
    ],
    ['voiture pas chère', { sort: 'PRICE_ASC' }],
    ['pick-up max 60k', { categories: ['PICKUP'], maxPrice: 60_000 }],
  ])('%s', (text, expected) => expect(read(text)).toEqual(expected));

  it('dit ce qui n’a pas été compris au lieu de l’inventer', () => {
    const { criteria, ignored } = interpretQuery('licorne rose à cotonou', CATALOG);
    expect(criteria).toEqual({ city: 'Cotonou' });
    expect(ignored).toEqual(['licorne', 'rose']);
  });

  it('ne propose jamais une catégorie fermée par l’administration', () => {
    expect(interpretQuery('minibus', CATALOG).criteria).toEqual({});
  });
});
