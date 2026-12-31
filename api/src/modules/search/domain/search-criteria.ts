import { rentalDays } from '../../vehicles/domain/vehicle-pricing';
import { SearchRuleError } from './search-rule-error';

/** Tris de MFC-04B §5. « Popularité » attend les réservations (MFC-05). */
export enum SearchSort {
  Relevance = 'RELEVANCE',
  PriceAsc = 'PRICE_ASC',
  PriceDesc = 'PRICE_DESC',
  Distance = 'DISTANCE',
  Rating = 'RATING',
  Newest = 'NEWEST',
}

/** Paramètres bruts, déjà typés par le DTO. */
export interface SearchInput {
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
  minLatitude?: number;
  minLongitude?: number;
  maxLatitude?: number;
  maxLongitude?: number;
  city?: string;
  countryCode?: string;
  startAt?: string;
  endAt?: string;
  minPrice?: number;
  maxPrice?: number;
  categories?: string[];
  brand?: string;
  model?: string;
  transmissions?: string[];
  energies?: string[];
  minSeats?: number;
  minIncludedKmPerDay?: number;
  minRating?: number;
  minReviews?: number;
  equipment?: string[];
  instantBooking?: boolean;
  delivery?: boolean;
  sort?: SearchSort;
  page?: number;
  pageSize?: number;
}

export interface SearchPolicy {
  defaultRadiusKm: number;
  maxRadiusKm: number;
  defaultPageSize: number;
  maxPageSize: number;
  /** page × taille maximale : évite les parcours profonds en OFFSET. */
  maxResultWindow: number;
  pastStartToleranceMinutes: number;
  horizonDays: number;
  mapMaxSpanDegrees: number;
  categories: string[];
  equipment: string[];
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface MapArea {
  minLatitude: number;
  minLongitude: number;
  maxLatitude: number;
  maxLongitude: number;
}

export interface SearchPeriod {
  startAt: Date;
  endAt: Date;
  /** Jours facturés, comme le devis de MFC-03E. */
  days: number;
}

export interface SearchFilters {
  minPrice: number | null;
  maxPrice: number | null;
  categories: string[];
  brand: string | null;
  model: string | null;
  transmissions: string[];
  energies: string[];
  minSeats: number | null;
  minIncludedKmPerDay: number | null;
  minRating: number | null;
  minReviews: number | null;
  equipment: string[];
  instantBooking: boolean | null;
  /** Livraison disponible (MFC-04B §3). */
  delivery: boolean | null;
}

export interface SearchCriteria {
  point: GeoPoint | null;
  /** null : pas de filtre de rayon (zone de carte ou ville). */
  radiusKm: number | null;
  area: MapArea | null;
  city: string | null;
  countryCode: string | null;
  period: SearchPeriod | null;
  filters: SearchFilters;
  sort: SearchSort;
  page: number;
  pageSize: number;
}

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const AREA_KEYS = ['minLatitude', 'minLongitude', 'maxLatitude', 'maxLongitude'] as const;

const text = (value: string | undefined) => value?.trim() || null;
const unique = (values: string[] | undefined) => [...new Set(values ?? [])];
const given = <T>(value: T | undefined): T | null => (value === undefined ? null : value);

function parsePoint(input: SearchInput): GeoPoint | null {
  const hasLatitude = input.latitude !== undefined;
  const hasLongitude = input.longitude !== undefined;
  if (hasLatitude !== hasLongitude) throw new SearchRuleError('SEARCH_COORDINATES_INCOMPLETE');
  return hasLatitude ? { latitude: input.latitude!, longitude: input.longitude! } : null;
}

function parseArea(input: SearchInput, policy: SearchPolicy): MapArea | null {
  const present = AREA_KEYS.filter((key) => input[key] !== undefined);
  if (!present.length) return null;
  if (present.length !== AREA_KEYS.length) throw new SearchRuleError('MAP_AREA_INVALID');
  const area: MapArea = {
    minLatitude: input.minLatitude!,
    minLongitude: input.minLongitude!,
    maxLatitude: input.maxLatitude!,
    maxLongitude: input.maxLongitude!,
  };
  if (area.minLatitude >= area.maxLatitude || area.minLongitude >= area.maxLongitude) {
    throw new SearchRuleError('MAP_AREA_INVALID');
  }
  const span = Math.max(area.maxLatitude - area.minLatitude, area.maxLongitude - area.minLongitude);
  if (span > policy.mapMaxSpanDegrees) {
    throw new SearchRuleError('MAP_AREA_TOO_LARGE', { maxSpanDegrees: policy.mapMaxSpanDegrees });
  }
  return area;
}

function parseRadius(input: SearchInput, policy: SearchPolicy): number {
  const radius = input.radiusKm ?? policy.defaultRadiusKm;
  if (radius > policy.maxRadiusKm) {
    throw new SearchRuleError('SEARCH_RADIUS_TOO_LARGE', { maxRadiusKm: policy.maxRadiusKm });
  }
  return radius;
}

export function parsePeriod(
  input: Pick<SearchInput, 'startAt' | 'endAt'>,
  policy: Pick<SearchPolicy, 'pastStartToleranceMinutes' | 'horizonDays'>,
  now: Date,
): SearchPeriod | null {
  if (!input.startAt && !input.endAt) return null;
  if (!input.startAt || !input.endAt) throw new SearchRuleError('SEARCH_DATES_INCOMPLETE');
  const startAt = new Date(input.startAt);
  const endAt = new Date(input.endAt);
  if (endAt <= startAt) throw new SearchRuleError('PERIOD_INVALID');
  if (startAt.getTime() < now.getTime() - policy.pastStartToleranceMinutes * MINUTE_MS) {
    throw new SearchRuleError('PERIOD_IN_PAST');
  }
  if (startAt.getTime() > now.getTime() + policy.horizonDays * DAY_MS) {
    throw new SearchRuleError('PERIOD_TOO_FAR', { horizonDays: policy.horizonDays });
  }
  return { startAt, endAt, days: rentalDays(startAt, endAt) };
}

function assertInCatalog(filter: string, values: string[], catalog: string[]): void {
  const unknown = values.filter((value) => !catalog.includes(value));
  if (unknown.length) throw new SearchRuleError('SEARCH_FILTER_UNAVAILABLE', { filter, unknown });
}

function parseFilters(input: SearchInput, policy: SearchPolicy): SearchFilters {
  const filters: SearchFilters = {
    minPrice: given(input.minPrice),
    maxPrice: given(input.maxPrice),
    categories: unique(input.categories),
    brand: text(input.brand),
    model: text(input.model),
    transmissions: unique(input.transmissions),
    energies: unique(input.energies),
    minSeats: given(input.minSeats),
    minIncludedKmPerDay: given(input.minIncludedKmPerDay),
    minRating: given(input.minRating),
    minReviews: given(input.minReviews),
    equipment: unique(input.equipment),
    instantBooking: given(input.instantBooking),
    delivery: given(input.delivery),
  };
  if (
    filters.minPrice !== null &&
    filters.maxPrice !== null &&
    filters.minPrice > filters.maxPrice
  ) {
    throw new SearchRuleError('PRICE_RANGE_INVALID');
  }
  assertInCatalog('categories', filters.categories, policy.categories);
  assertInCatalog('equipment', filters.equipment, policy.equipment);
  return filters;
}

function parsePaging(input: SearchInput, policy: SearchPolicy) {
  const page = input.page ?? 1;
  const pageSize = Math.min(input.pageSize ?? policy.defaultPageSize, policy.maxPageSize);
  if (page * pageSize > policy.maxResultWindow) {
    throw new SearchRuleError('SEARCH_PAGE_TOO_FAR', { maxResults: policy.maxResultWindow });
  }
  return { page, pageSize };
}

/**
 * Valide et normalise une recherche (MFC-04A §7, MFC-04B §8). Tous les critères se combinent :
 * zone de carte, sinon rayon autour du point ; ville ; période ; filtres.
 */
export function parseCriteria(input: SearchInput, policy: SearchPolicy, now: Date): SearchCriteria {
  const point = parsePoint(input);
  const area = parseArea(input, policy);
  const city = text(input.city);
  if (!point && !area && !city) throw new SearchRuleError('SEARCH_LOCATION_REQUIRED');
  const sort = input.sort ?? SearchSort.Relevance;
  if (sort === SearchSort.Distance && !point) {
    throw new SearchRuleError('SEARCH_SORT_REQUIRES_POSITION');
  }
  return {
    point,
    radiusKm: point && !area ? parseRadius(input, policy) : null,
    area,
    city,
    countryCode: text(input.countryCode),
    period: parsePeriod(input, policy, now),
    filters: parseFilters(input, policy),
    sort,
    ...parsePaging(input, policy),
  };
}
