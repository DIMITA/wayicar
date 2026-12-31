import { parseCriteria, SearchInput, SearchPolicy, SearchSort } from './search-criteria';
import { SearchRuleError } from './search-rule-error';

const now = new Date('2026-10-20T10:00:00Z');

const policy: SearchPolicy = {
  defaultRadiusKm: 15,
  maxRadiusKm: 100,
  defaultPageSize: 20,
  maxPageSize: 50,
  maxResultWindow: 1000,
  pastStartToleranceMinutes: 15,
  horizonDays: 365,
  mapMaxSpanDegrees: 2,
  categories: ['ECONOMY', 'SEDAN', 'SUV'],
  equipment: ['AIR_CONDITIONING', 'GPS'],
};

const cotonou: SearchInput = { latitude: 6.36, longitude: 2.42 };

const ruleCode = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof SearchRuleError) return error.code;
    throw error;
  }
  return null;
};

describe('parseCriteria : lieu', () => {
  it('cherche autour d’un point avec le rayon par défaut configurable', () => {
    const criteria = parseCriteria(cotonou, policy, now);
    expect(criteria.point).toEqual({ latitude: 6.36, longitude: 2.42 });
    expect(criteria.radiusKm).toBe(15);
    expect(criteria.area).toBeNull();
  });

  it('accepte une recherche par ville seule', () => {
    const criteria = parseCriteria({ city: '  Cotonou ', countryCode: 'BJ' }, policy, now);
    expect(criteria.city).toBe('Cotonou');
    expect(criteria.countryCode).toBe('BJ');
    expect(criteria.point).toBeNull();
    expect(criteria.radiusKm).toBeNull();
  });

  it('exige un lieu : point, zone de carte ou ville', () => {
    expect(ruleCode(() => parseCriteria({}, policy, now))).toBe('SEARCH_LOCATION_REQUIRED');
  });

  it('refuse une latitude sans longitude', () => {
    expect(ruleCode(() => parseCriteria({ latitude: 6.36 }, policy, now))).toBe(
      'SEARCH_COORDINATES_INCOMPLETE',
    );
  });

  it('refuse un rayon au-delà du maximum configuré', () => {
    expect(ruleCode(() => parseCriteria({ ...cotonou, radiusKm: 150 }, policy, now))).toBe(
      'SEARCH_RADIUS_TOO_LARGE',
    );
  });

  it('accepte une zone de carte et ignore alors le rayon', () => {
    const criteria = parseCriteria(
      { ...cotonou, minLatitude: 6.3, minLongitude: 2.3, maxLatitude: 6.5, maxLongitude: 2.5 },
      policy,
      now,
    );
    expect(criteria.area).toEqual({
      minLatitude: 6.3,
      minLongitude: 2.3,
      maxLatitude: 6.5,
      maxLongitude: 2.5,
    });
    expect(criteria.radiusKm).toBeNull();
    expect(criteria.point).toEqual({ latitude: 6.36, longitude: 2.42 });
  });

  it('refuse une zone incomplète, inversée ou trop étendue', () => {
    expect(ruleCode(() => parseCriteria({ minLatitude: 6.3 }, policy, now))).toBe(
      'MAP_AREA_INVALID',
    );
    expect(
      ruleCode(() =>
        parseCriteria(
          { minLatitude: 6.5, minLongitude: 2.3, maxLatitude: 6.3, maxLongitude: 2.5 },
          policy,
          now,
        ),
      ),
    ).toBe('MAP_AREA_INVALID');
    expect(
      ruleCode(() =>
        parseCriteria(
          { minLatitude: 5, minLongitude: 1, maxLatitude: 8, maxLongitude: 2 },
          policy,
          now,
        ),
      ),
    ).toBe('MAP_AREA_TOO_LARGE');
  });
});

describe('parseCriteria : dates', () => {
  const period = { startAt: '2026-11-02T09:00:00Z', endAt: '2026-11-05T18:00:00Z' };

  it('calcule le nombre de jours facturés (tranches de 24 h entamées)', () => {
    const criteria = parseCriteria({ ...cotonou, ...period }, policy, now);
    expect(criteria.period).toEqual({
      startAt: new Date(period.startAt),
      endAt: new Date(period.endAt),
      days: 4,
    });
  });

  it('les dates sont facultatives, mais vont ensemble', () => {
    expect(parseCriteria(cotonou, policy, now).period).toBeNull();
    expect(
      ruleCode(() => parseCriteria({ ...cotonou, startAt: period.startAt }, policy, now)),
    ).toBe('SEARCH_DATES_INCOMPLETE');
  });

  it('refuse une date de début postérieure à la date de fin', () => {
    expect(
      ruleCode(() =>
        parseCriteria({ ...cotonou, startAt: period.endAt, endAt: period.startAt }, policy, now),
      ),
    ).toBe('PERIOD_INVALID');
  });

  it('refuse des dates passées, avec une tolérance pour « maintenant »', () => {
    expect(
      ruleCode(() =>
        parseCriteria(
          { ...cotonou, startAt: '2026-10-19T09:00:00Z', endAt: '2026-10-21T09:00:00Z' },
          policy,
          now,
        ),
      ),
    ).toBe('PERIOD_IN_PAST');
    expect(
      parseCriteria(
        { ...cotonou, startAt: '2026-10-20T09:50:00Z', endAt: '2026-10-21T09:00:00Z' },
        policy,
        now,
      ).period,
    ).not.toBeNull();
  });

  it('refuse un début au-delà de l’horizon du calendrier', () => {
    expect(
      ruleCode(() =>
        parseCriteria(
          { ...cotonou, startAt: '2027-12-01T09:00:00Z', endAt: '2027-12-03T09:00:00Z' },
          policy,
          now,
        ),
      ),
    ).toBe('PERIOD_TOO_FAR');
  });
});

describe('parseCriteria : filtres', () => {
  it('combine tous les filtres fournis', () => {
    const criteria = parseCriteria(
      {
        ...cotonou,
        minPrice: 10_000,
        maxPrice: 40_000,
        categories: ['SUV'],
        brand: ' Toyota ',
        transmissions: ['AUTOMATIC'],
        energies: ['DIESEL'],
        minSeats: 5,
        minIncludedKmPerDay: 200,
        minRating: 4,
        minReviews: 3,
        equipment: ['GPS'],
        instantBooking: true,
      },
      policy,
      now,
    );
    expect(criteria.filters).toEqual({
      minPrice: 10_000,
      maxPrice: 40_000,
      categories: ['SUV'],
      brand: 'Toyota',
      model: null,
      transmissions: ['AUTOMATIC'],
      energies: ['DIESEL'],
      minSeats: 5,
      minIncludedKmPerDay: 200,
      minRating: 4,
      minReviews: 3,
      equipment: ['GPS'],
      instantBooking: true,
      delivery: null,
    });
  });

  it('sans filtre, aucun critère n’est retenu', () => {
    expect(parseCriteria(cotonou, policy, now).filters).toEqual({
      minPrice: null,
      maxPrice: null,
      categories: [],
      brand: null,
      model: null,
      transmissions: [],
      energies: [],
      minSeats: null,
      minIncludedKmPerDay: null,
      minRating: null,
      minReviews: null,
      equipment: [],
      instantBooking: null,
      delivery: null,
    });
  });

  it('refuse un prix minimum supérieur au prix maximum', () => {
    expect(
      ruleCode(() =>
        parseCriteria({ ...cotonou, minPrice: 50_000, maxPrice: 20_000 }, policy, now),
      ),
    ).toBe('PRICE_RANGE_INVALID');
  });

  it('refuse une catégorie ou un équipement absent du catalogue (filtre indisponible)', () => {
    expect(ruleCode(() => parseCriteria({ ...cotonou, categories: ['TANK'] }, policy, now))).toBe(
      'SEARCH_FILTER_UNAVAILABLE',
    );
    expect(ruleCode(() => parseCriteria({ ...cotonou, equipment: ['JACUZZI'] }, policy, now))).toBe(
      'SEARCH_FILTER_UNAVAILABLE',
    );
  });

  it('dédoublonne les valeurs multiples', () => {
    const criteria = parseCriteria({ ...cotonou, categories: ['SUV', 'SUV'] }, policy, now);
    expect(criteria.filters.categories).toEqual(['SUV']);
  });
});

describe('parseCriteria : tri et pagination', () => {
  it('trie par pertinence et pagine par défaut', () => {
    const criteria = parseCriteria(cotonou, policy, now);
    expect(criteria.sort).toBe(SearchSort.Relevance);
    expect(criteria.page).toBe(1);
    expect(criteria.pageSize).toBe(20);
  });

  it('le tri par distance exige une position', () => {
    expect(
      ruleCode(() => parseCriteria({ city: 'Cotonou', sort: SearchSort.Distance }, policy, now)),
    ).toBe('SEARCH_SORT_REQUIRES_POSITION');
    expect(parseCriteria({ ...cotonou, sort: SearchSort.Distance }, policy, now).sort).toBe(
      SearchSort.Distance,
    );
  });

  it('plafonne la taille de page et refuse une page trop lointaine', () => {
    expect(parseCriteria({ ...cotonou, pageSize: 500 }, policy, now).pageSize).toBe(50);
    expect(ruleCode(() => parseCriteria({ ...cotonou, page: 60, pageSize: 20 }, policy, now))).toBe(
      'SEARCH_PAGE_TOO_FAR',
    );
  });
});
