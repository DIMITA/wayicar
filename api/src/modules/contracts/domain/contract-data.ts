import { formatXof } from '../../../common/money/xof';
import { ContractRuleError } from './contract-rule-error';

export interface IdentityDocumentFacts {
  kind: string;
  last4: string | null;
  issuingCountry: string | null;
}

export interface DrivingLicenceFacts {
  last4: string | null;
  categories: string[];
  expiryDate: string | null;
}

/** Identité vérifiée (KYC) : jamais de numéro de pièce complet dans un contrat (minimisation). */
export interface PartyFacts {
  userId: string;
  fullName: string;
  city: string | null;
  identityDocument: IdentityDocumentFacts | null;
  drivingLicence: DrivingLicenceFacts | null;
}

/**
 * Contenu figé d'un contrat (RG-DOC-01) : les données validées de la réservation au moment de la
 * génération. Stocké tel quel avec le document et jamais recalculé.
 */
export interface ContractData {
  bookingId: string;
  bookingReference: string;
  /** Fuseau du véhicule : les dates du contrat sont exprimées en heure locale. */
  timezone: string;
  renter: PartyFacts;
  owner: PartyFacts;
  vehicle: {
    id: string;
    brand: string;
    model: string;
    version: string | null;
    year: number;
    color: string | null;
    plateNumber: string;
    countryCode: string | null;
    city: string | null;
    locationLabel: string | null;
    address: string | null;
  };
  period: { startAt: string; endAt: string; days: number };
  options: { code: string; amount: number }[];
  price: {
    currency: 'XOF';
    rentalAmount: number;
    optionsAmount: number;
    subtotal: number;
    serviceFeeAmount: number;
    depositAmount: number;
    totalAmount: number;
    includedKm: number | null;
    extraKmPrice: number | null;
  };
  cancellation: {
    policy: string;
    tiers: { minHoursBeforeStart: number; refundPercent: number }[];
  };
  ownerRules: string | null;
  /** Version des conditions générales acceptées. */
  termsVersion: string;
}

export type AmendmentKind = 'MODIFICATION' | 'EXTENSION' | 'ADMIN';

export interface AmendmentData {
  sequence: number;
  kind: AmendmentKind;
  /** Texte d'une décision administrative (avenant manuel, MFC-07C §4). */
  note: string | null;
  /** Conditions en vigueur : dernière version signée du contrat ou d'un avenant. */
  previous: ContractData;
  current: ContractData;
}

export interface DocumentMeta {
  number: string;
  version: number;
  generatedAt: Date;
}

/** MFC-07A §8 : données obligatoires manquantes ou incohérentes. */
export function assertContractData(data: ContractData): void {
  const missing = [
    ['renter.fullName', data.renter.fullName],
    ['renter.identityDocument', data.renter.identityDocument],
    ['renter.drivingLicence', data.renter.drivingLicence],
    ['owner.fullName', data.owner.fullName],
    ['owner.identityDocument', data.owner.identityDocument],
    ['vehicle.brand', data.vehicle.brand],
    ['vehicle.model', data.vehicle.model],
    ['vehicle.plateNumber', data.vehicle.plateNumber],
  ]
    .filter(([, value]) => !value)
    .map(([field]) => field as string);
  if (missing.length) throw new ContractRuleError('CONTRACT_DATA_INCOMPLETE', { missing });

  const { price, period } = data;
  const consistent =
    Date.parse(period.endAt) > Date.parse(period.startAt) &&
    price.subtotal === price.rentalAmount + price.optionsAmount &&
    price.totalAmount === price.subtotal + price.serviceFeeAmount + price.depositAmount &&
    Object.values(price).every((value) => typeof value !== 'number' || value >= 0);
  if (!consistent) throw new ContractRuleError('CONTRACT_DATA_INCONSISTENT');
}

const IDENTITY_KINDS: Record<string, string> = {
  NATIONAL_ID: 'Carte nationale d’identité',
  PASSPORT: 'Passeport',
  RESIDENCE_PERMIT: 'Titre de séjour',
};

const OPTION_LABELS: Record<string, string> = {
  DELIVERY: 'Livraison du véhicule',
  CHILD_SEAT: 'Siège enfant',
  ROOF_RACK: 'Galerie de toit',
  BIKE_RACK: 'Porte-vélos',
  SNOW_CHAINS: 'Chaînes',
  ADDITIONAL_DRIVER: 'Conducteur supplémentaire',
  FULL_TANK: 'Plein de carburant',
  PREMIUM_CLEANING: 'Nettoyage premium',
};

const POLICY_LABELS: Record<string, string> = {
  FLEXIBLE: 'Flexible',
  MODERATE: 'Modérée',
  STRICT: 'Stricte',
};

const AMENDMENT_REASONS: Record<AmendmentKind, string> = {
  MODIFICATION: 'Modification de la réservation',
  EXTENSION: 'Prolongation de la location',
  ADMIN: 'Décision administrative',
};

export function formatLocalDateTime(instant: Date | string, timezone: string): string {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('day')}/${part('month')}/${part('year')} à ${part('hour')}:${part('minute')}`;
}

const formatDate = (isoDate: string) => isoDate.split('-').reverse().join('/');

function identityText(document: IdentityDocumentFacts | null): string {
  if (!document) return '';
  const kind = IDENTITY_KINDS[document.kind] ?? 'Pièce d’identité';
  const country = document.issuingCountry ? ` (${document.issuingCountry})` : '';
  const number = document.last4 ? ` n° se terminant par ${document.last4}` : '';
  return `${kind}${country}${number}`;
}

function licenceText(licence: DrivingLicenceFacts | null): string {
  if (!licence) return '';
  const parts = ['Permis de conduire'];
  if (licence.last4) parts[0] += ` n° se terminant par ${licence.last4}`;
  if (licence.categories.length) parts.push(`catégorie(s) ${licence.categories.join(', ')}`);
  if (licence.expiryDate) parts.push(`valable jusqu’au ${formatDate(licence.expiryDate)}`);
  return parts.join(', ');
}

function vehicleText(vehicle: ContractData['vehicle']): string {
  const name = [vehicle.brand, vehicle.model, vehicle.version].filter(Boolean).join(' ');
  return `${name} (${vehicle.year})${vehicle.color ? `, couleur ${vehicle.color}` : ''}`;
}

function locationText(vehicle: ContractData['vehicle']): string {
  const area = [vehicle.locationLabel, vehicle.city].filter(Boolean).join(', ');
  return vehicle.address ? `${area} — ${vehicle.address}` : area;
}

function optionsText(options: ContractData['options']): string {
  if (!options.length) return 'Aucune';
  return options
    .map((option) => `${OPTION_LABELS[option.code] ?? option.code} (${formatXof(option.amount)})`)
    .join(', ');
}

function cancellationText(tiers: ContractData['cancellation']['tiers']): string {
  if (!tiers.length) return 'Aucun remboursement de la location en cas d’annulation.';
  const [first, ...rest] = tiers.map(
    (tier) => `${tier.refundPercent} % au moins ${tier.minHoursBeforeStart} h avant`,
  );
  const head = first.replace(
    / au moins (\d+) h avant$/,
    ' de la location remboursés pour une annulation au moins $1 h avant le départ',
  );
  return `${[head, ...rest].join(' ; ')} ; aucun remboursement en deçà.`;
}

function extraKmText(price: ContractData['price']): string {
  if (price.includedKm === null) return 'Kilométrage illimité';
  const extra =
    price.extraKmPrice === null ? '' : `${formatXof(price.extraKmPrice)} par km au-delà de `;
  return `${extra}${price.includedKm} km inclus`;
}

export function contractVariables(data: ContractData, meta: DocumentMeta): Record<string, string> {
  const at = (instant: Date | string) => formatLocalDateTime(instant, data.timezone);
  return {
    'contract.number': meta.number,
    'document.number': meta.number,
    'contract.version': String(meta.version),
    'contract.generatedAt': at(meta.generatedAt),
    'booking.reference': data.bookingReference,
    'booking.options': optionsText(data.options),
    'renter.fullName': data.renter.fullName,
    'renter.city': data.renter.city ?? 'Non renseignée',
    'renter.identityDocument': identityText(data.renter.identityDocument),
    'renter.drivingLicence': licenceText(data.renter.drivingLicence),
    'owner.fullName': data.owner.fullName,
    'owner.city': data.owner.city ?? 'Non renseignée',
    'owner.identityDocument': identityText(data.owner.identityDocument),
    'owner.rules': data.ownerRules?.trim() || 'Aucune règle particulière',
    'vehicle.description': vehicleText(data.vehicle),
    'vehicle.plateNumber': data.vehicle.plateNumber,
    'vehicle.location': locationText(data.vehicle),
    'period.start': at(data.period.startAt),
    'period.end': at(data.period.endAt),
    'period.days': `${data.period.days} jour(s)`,
    'price.rental': formatXof(data.price.rentalAmount),
    'price.options': formatXof(data.price.optionsAmount),
    'price.serviceFee': formatXof(data.price.serviceFeeAmount),
    'price.subtotal': formatXof(data.price.subtotal),
    'price.deposit': formatXof(data.price.depositAmount),
    'price.total': formatXof(data.price.totalAmount),
    'price.extraKm': extraKmText(data.price),
    'cancellation.policy': POLICY_LABELS[data.cancellation.policy] ?? data.cancellation.policy,
    'cancellation.rules': cancellationText(data.cancellation.tiers),
    'terms.version': data.termsVersion,
  };
}

export interface AmendmentChange {
  field: string;
  label: string;
  before: string;
  after: string;
}

const COMPARED: [field: string, label: string][] = [
  ['period.start', 'Début de location'],
  ['period.end', 'Fin de location'],
  ['period.days', 'Durée'],
  ['booking.options', 'Options'],
  ['price.rental', 'Montant de la location'],
  ['price.options', 'Montant des options'],
  ['price.serviceFee', 'Frais de service'],
  ['price.deposit', 'Caution'],
  ['price.total', 'Total payé par le locataire'],
];

/** MFC-07C §3 : comparaison avec les conditions en vigueur, seulement ce qui change. */
export function amendmentChanges(previous: ContractData, current: ContractData): AmendmentChange[] {
  const meta = { number: '', version: 0, generatedAt: new Date(0) };
  const before = contractVariables(previous, meta);
  const after = contractVariables(current, meta);
  return COMPARED.filter(([field]) => before[field] !== after[field]).map(([field, label]) => ({
    field,
    label,
    before: before[field],
    after: after[field],
  }));
}

export function amendmentVariables(
  amendment: AmendmentData,
  meta: DocumentMeta,
  contract: string,
): Record<string, string> {
  const changes = amendmentChanges(amendment.previous, amendment.current);
  return {
    ...contractVariables(amendment.current, meta),
    'contract.number': contract,
    'amendment.number': String(amendment.sequence),
    'amendment.reason': AMENDMENT_REASONS[amendment.kind],
    'amendment.changes': changes.length
      ? changes.map((change) => `• ${change.label} : ${change.before} → ${change.after}`).join('\n')
      : 'Aucune modification des conditions financières ou de la période.',
    'amendment.note': amendment.note?.trim() || 'Aucune',
  };
}
