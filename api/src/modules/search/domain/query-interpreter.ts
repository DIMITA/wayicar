import { Energy, Transmission } from '../../vehicles/domain/vehicle-details';
import { SearchInput, SearchSort } from './search-criteria';

export interface QueryCatalog {
  cities: string[];
  models: Record<string, string[]>;
  categories: string[];
  equipment: string[];
}

export interface Interpretation {
  criteria: SearchInput;
  /** Mots non compris, montrés à l'utilisateur. */
  ignored: string[];
}

const CATEGORY_WORDS: Record<string, string> = {
  suv: 'SUV',
  '4x4': 'SUV',
  'tout terrain': 'SUV',
  'pick up': 'PICKUP',
  pickup: 'PICKUP',
  berline: 'SEDAN',
  citadine: 'ECONOMY',
  economique: 'ECONOMY',
  monospace: 'MINIVAN',
  minibus: 'VAN',
  utilitaire: 'VAN',
  fourgon: 'VAN',
  luxe: 'PREMIUM',
  premium: 'PREMIUM',
};
const EQUIPMENT_WORDS: Record<string, string> = {
  climatisation: 'AIR_CONDITIONING',
  climatise: 'AIR_CONDITIONING',
  climatisee: 'AIR_CONDITIONING',
  clim: 'AIR_CONDITIONING',
  gps: 'GPS',
  bluetooth: 'BLUETOOTH',
  carplay: 'APPLE_CARPLAY',
  'android auto': 'ANDROID_AUTO',
  'camera de recul': 'REVERSE_CAMERA',
};
const ENERGY_WORDS: Record<string, Energy> = {
  essence: Energy.Petrol,
  diesel: Energy.Diesel,
  gasoil: Energy.Diesel,
  hybride: Energy.Hybrid,
  electrique: Energy.Electric,
};
const TRANSMISSION_WORDS: Record<string, Transmission> = {
  automatique: Transmission.Automatic,
  manuelle: Transmission.Manual,
  manuel: Transmission.Manual,
};
const FILLER = new Set(
  `a au aux avec boite cfa cherche dans de des du en et f fcfa francs i je jour jours la le les
   location louer ma mon par pour prix sur un une vehicule veux ville voiture voudrais xof auto`.split(
    /\s+/,
  ),
);
const AMOUNT = String.raw`(\d{1,3}(?: \d{3})+|\d+)( ?k\b)?`;

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const amountOf = (digits: string, thousands?: string) =>
  Number(digits.replace(/ /g, '')) * (thousands ? 1000 : 1);

/**
 * Comprend une phrase courte par règles, sans modèle de langage : le résultat s'explique toujours
 * et ne quitte pas l'application. Chaque élément reconnu est retiré de la phrase.
 */
export function interpretQuery(text: string, catalog: QueryCatalog): Interpretation {
  let rest = ` ${plain(text)} `;
  const criteria: SearchInput = {};
  const take = (pattern: RegExp): RegExpExecArray | null => {
    const match = pattern.exec(rest);
    if (match) rest = rest.replace(match[0], ' ');
    return match;
  };
  const takeWord = (word: string) => !!word && take(new RegExp(` ${plain(word)}(?= )`)) !== null;
  const takeAll = <T>(words: Record<string, T>, allowed?: T[]): T[] => [
    ...new Set(
      Object.entries(words)
        .filter(([, value]) => !allowed || allowed.includes(value))
        .filter(([word]) => takeWord(word))
        .map(([, value]) => value),
    ),
  ];

  const seats = take(/ (\d{1,2}) (?:places|personnes|sieges)(?= )/);
  if (seats) criteria.minSeats = Number(seats[1]);

  const range = take(new RegExp(` entre ${AMOUNT} et ${AMOUNT}(?= )`));
  if (range) {
    const bounds = [amountOf(range[1], range[2]), amountOf(range[3], range[4])];
    criteria.minPrice = Math.min(...bounds);
    criteria.maxPrice = Math.max(...bounds);
  } else {
    const max = take(new RegExp(` (?:moins de|max|maximum|jusqu a|sous) ${AMOUNT}(?= )`));
    if (max) criteria.maxPrice = amountOf(max[1], max[2]);
    const min = take(new RegExp(` (?:plus de|min|minimum|a partir de) ${AMOUNT}(?= )`));
    if (min) criteria.minPrice = amountOf(min[1], min[2]);
  }
  if (take(/ (?:pas chere?s?|moins chere?s?|bon marche)(?= )/)) criteria.sort = SearchSort.PriceAsc;

  // « Calavi » suffit pour « Abomey-Calavi ».
  const city =
    catalog.cities.find((name) => takeWord(name)) ??
    catalog.cities.find((name) => {
      const last = plain(name).split(' ');
      return last.length > 1 && takeWord(last[last.length - 1]);
    });
  if (city) criteria.city = city;

  for (const [brand, models] of Object.entries(catalog.models)) {
    const model = models.find((name) => takeWord(name));
    if (takeWord(brand) || model) {
      criteria.brand = brand;
      if (model) criteria.model = model;
      break;
    }
  }

  const categories = takeAll(CATEGORY_WORDS, catalog.categories);
  if (categories.length) criteria.categories = categories;
  const equipment = takeAll(EQUIPMENT_WORDS, catalog.equipment);
  if (equipment.length) criteria.equipment = equipment;
  const energies = takeAll(ENERGY_WORDS);
  if (energies.length) criteria.energies = energies;
  const transmissions = takeAll(TRANSMISSION_WORDS);
  if (transmissions.length) criteria.transmissions = transmissions;
  if (take(/ (?:livraison|livree?)(?= )/)) criteria.delivery = true;
  if (take(/ (?:instantanee?|immediate?)(?= )/)) criteria.instantBooking = true;

  return { criteria, ignored: rest.split(' ').filter((word) => word && !FILLER.has(word)) };
}
