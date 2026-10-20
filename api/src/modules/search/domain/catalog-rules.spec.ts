import { VehicleStatus } from '../../vehicles/domain/vehicle-status';
import {
  assertBelowLimit,
  comparisonDifferences,
  FavoriteStatus,
  favoriteStatus,
  historyFingerprint,
  validateComparison,
} from './catalog-rules';
import { SearchRuleError } from './search-rule-error';

const rule = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof SearchRuleError) return { code: error.code, details: error.details };
    throw error;
  }
  return null;
};

describe('validateComparison (MFC-04E)', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];

  it('compare de 2 au maximum configuré, sans doublon', () => {
    expect(validateComparison(['a', 'b', 'a'], 4)).toEqual(['a', 'b']);
    expect(validateComparison(ids.slice(0, 4), 4)).toHaveLength(4);
  });

  it('refuse un seul véhicule', () => {
    expect(rule(() => validateComparison(['a', 'a'], 4))).toEqual({
      code: 'COMPARE_COUNT_INVALID',
      details: { min: 2, max: 4 },
    });
  });

  it('signale la limite atteinte', () => {
    expect(rule(() => validateComparison(ids, 4))).toEqual({
      code: 'COMPARE_LIMIT_REACHED',
      details: { max: 4 },
    });
  });
});

describe('comparisonDifferences', () => {
  it('liste les critères dont les valeurs diffèrent', () => {
    expect(
      comparisonDifferences([
        { seats: 5, energy: 'PETROL', equipment: ['GPS', 'ABS'], dailyPrice: 30_000 },
        { seats: 5, energy: 'DIESEL', equipment: ['ABS', 'GPS'], dailyPrice: 30_000 },
      ]),
    ).toEqual(['energy']);
  });

  it('une valeur absente d’un côté est une différence', () => {
    expect(comparisonDifferences([{ trunkLitres: 400 }, { trunkLitres: null }])).toEqual([
      'trunkLitres',
    ]);
  });
});

describe('favoriteStatus (MFC-04F §7)', () => {
  const published = { vehicleStatus: VehicleStatus.Published, bookable: true, bookedNow: false };

  it('disponible, réservé, suspendu ou indisponible', () => {
    expect(favoriteStatus(published)).toBe(FavoriteStatus.Available);
    expect(favoriteStatus({ ...published, bookedNow: true })).toBe(FavoriteStatus.Reserved);
    expect(favoriteStatus({ ...published, vehicleStatus: VehicleStatus.Suspended })).toBe(
      FavoriteStatus.Suspended,
    );
    expect(favoriteStatus({ ...published, bookable: false })).toBe(FavoriteStatus.Unavailable);
    expect(favoriteStatus({ ...published, vehicleStatus: VehicleStatus.PendingReview })).toBe(
      FavoriteStatus.Unavailable,
    );
  });

  it('un véhicule archivé ou supprimé disparaît des favoris', () => {
    expect(favoriteStatus({ ...published, vehicleStatus: VehicleStatus.Archived })).toBeNull();
    expect(favoriteStatus({ ...published, vehicleStatus: VehicleStatus.Deleted })).toBeNull();
  });
});

describe('assertBelowLimit', () => {
  it('refuse au-delà du plafond configuré', () => {
    expect(rule(() => assertBelowLimit('FAVORITES_LIMIT_REACHED', 199, 200))).toBeNull();
    expect(rule(() => assertBelowLimit('FAVORITES_LIMIT_REACHED', 200, 200))).toEqual({
      code: 'FAVORITES_LIMIT_REACHED',
      details: { max: 200 },
    });
  });
});

describe('historyFingerprint (MFC-04A, historique des recherches)', () => {
  it('ignore l’ordre des clés, la pagination et les valeurs vides', () => {
    expect(historyFingerprint({ city: 'Cotonou', minPrice: 10_000, page: 2, pageSize: 20 })).toBe(
      historyFingerprint({ minPrice: 10_000, city: 'Cotonou', brand: undefined }),
    );
  });

  it('distingue deux recherches différentes', () => {
    expect(historyFingerprint({ city: 'Cotonou' })).not.toBe(
      historyFingerprint({ city: 'Porto-Novo' }),
    );
  });
});
