import { parseCsv } from '../../../common/csv/parse-csv';
import { VehicleRuleError } from '../../vehicles/domain/vehicle-rule-error';

export const MAX_IMPORT_ROWS = 200;

/** Titre de colonne (sans accent ni majuscule) → champ de la fiche. */
const COLUMNS: Record<string, string> = {
  marque: 'brand',
  modele: 'model',
  version: 'version',
  annee: 'year',
  immatriculation: 'plateNumber',
  vin: 'vin',
  kilometrage: 'mileageKm',
  energie: 'energy',
  boite: 'transmission',
  places: 'seats',
  portes: 'doors',
  couleur: 'color',
  categorie: 'category',
  description: 'description',
  pays: 'countryCode',
  ville: 'city',
  quartier: 'locationLabel',
  adresse: 'address',
};
const REQUIRED = ['brand', 'model', 'year', 'plateNumber'];
const NUMBERS = new Set(['year', 'mileageKm', 'seats', 'doors']);
const CODES: Record<string, string> = {
  essence: 'PETROL',
  diesel: 'DIESEL',
  gasoil: 'DIESEL',
  hybride: 'HYBRID',
  electrique: 'ELECTRIC',
  gpl: 'LPG',
  manuelle: 'MANUAL',
  automatique: 'AUTOMATIC',
};

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

export interface ImportRow {
  /** Numéro de ligne dans le tableur. */
  line: number;
  values: Record<string, string | number>;
}

function valueOf(field: string, cell: string): string | number {
  if (NUMBERS.has(field)) {
    const digits = cell.replace(/\s/g, '');
    return /^\d+$/.test(digits) ? Number(digits) : cell;
  }
  if (field === 'energy' || field === 'transmission') return CODES[plain(cell)] ?? cell;
  return cell;
}

/** Une colonne inconnue est ignorée ; les valeurs sont validées ensuite comme une saisie. */
export function importRows(content: string): ImportRow[] {
  const [header = [], ...rows] = parseCsv(content);
  const fields = header.map((title) => COLUMNS[plain(title)]);
  const missing = REQUIRED.filter((field) => !fields.includes(field));
  if (missing.length) throw new VehicleRuleError('IMPORT_COLUMNS_MISSING', { missing });
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new VehicleRuleError('IMPORT_TOO_LONG', { max: MAX_IMPORT_ROWS });
  }
  return rows.map((cells, index) => ({
    line: index + 2,
    values: Object.fromEntries(
      fields.flatMap((field, column) =>
        field && cells[column] ? [[field, valueOf(field, cells[column])]] : [],
      ),
    ),
  }));
}
