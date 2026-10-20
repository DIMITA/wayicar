import { VehicleStatus } from '../../vehicles/domain/vehicle-status';
import { SearchRuleError } from './search-rule-error';

const MIN_COMPARED = 2;

/** Identifiants dédoublonnés, entre 2 et le maximum configuré (MFC-04E §6). */
export function validateComparison(ids: string[], maxCompared: number): string[] {
  const unique = [...new Set(ids)];
  if (unique.length > maxCompared) {
    throw new SearchRuleError('COMPARE_LIMIT_REACHED', { max: maxCompared });
  }
  if (unique.length < MIN_COMPARED) {
    throw new SearchRuleError('COMPARE_COUNT_INVALID', { min: MIN_COMPARED, max: maxCompared });
  }
  return unique;
}

/** Les listes (équipements) se comparent comme des ensembles. */
const normalized = (value: unknown) =>
  JSON.stringify(
    Array.isArray(value) ? [...(value as unknown[])].map(String).sort() : (value ?? null),
  );

/** Critères dont la valeur n'est pas la même pour tous les véhicules comparés (MFC-04E §3). */
export function comparisonDifferences(rows: Record<string, unknown>[]): string[] {
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return keys.filter((key) => new Set(rows.map((row) => normalized(row[key]))).size > 1);
}

export enum FavoriteStatus {
  Available = 'AVAILABLE',
  Reserved = 'RESERVED',
  Suspended = 'SUSPENDED',
  Unavailable = 'UNAVAILABLE',
}

const GONE = [VehicleStatus.Archived, VehicleStatus.Deleted];

/** null : véhicule archivé ou supprimé, retiré automatiquement des favoris (MFC-04F §6). */
export function favoriteStatus(state: {
  vehicleStatus: VehicleStatus;
  bookable: boolean;
  bookedNow: boolean;
}): FavoriteStatus | null {
  if (GONE.includes(state.vehicleStatus)) return null;
  if (state.vehicleStatus === VehicleStatus.Suspended) return FavoriteStatus.Suspended;
  if (state.vehicleStatus !== VehicleStatus.Published || !state.bookable) {
    return FavoriteStatus.Unavailable;
  }
  return state.bookedNow ? FavoriteStatus.Reserved : FavoriteStatus.Available;
}

export function assertBelowLimit(code: string, count: number, max: number): void {
  if (count >= max) throw new SearchRuleError(code, { max });
}

const PAGING_KEYS = new Set(['page', 'pageSize']);

/** Empreinte d'une recherche : deux recherches identiques n'occupent qu'une ligne d'historique. */
export function historyFingerprint(input: Record<string, unknown>): string {
  const entries = Object.entries(input)
    .filter(([key, value]) => !PAGING_KEYS.has(key) && value !== undefined && value !== null)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(entries);
}
