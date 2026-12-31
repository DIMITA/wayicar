import { formatXof } from '../../../common/money/xof';
import { ContractRuleError } from './contract-rule-error';
import { ContractLanguage, ContractWording, contractWording } from './contract-wording';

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

export function formatLocalDateTime(
  instant: Date | string,
  timezone: string,
  language: ContractLanguage = 'fr',
): string {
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
  return contractWording(language).dateTime(
    `${part('day')}/${part('month')}/${part('year')}`,
    `${part('hour')}:${part('minute')}`,
  );
}

const formatDate = (isoDate: string) => isoDate.split('-').reverse().join('/');

function identityText(document: IdentityDocumentFacts | null, words: ContractWording): string {
  if (!document) return '';
  const kind = words.identityKinds[document.kind] ?? words.otherIdentity;
  const country = document.issuingCountry ? ` (${document.issuingCountry})` : '';
  return `${kind}${country}${document.last4 ? words.endingWith(document.last4) : ''}`;
}

function licenceText(licence: DrivingLicenceFacts | null, words: ContractWording): string {
  if (!licence) return '';
  const parts = [words.licence + (licence.last4 ? words.endingWith(licence.last4) : '')];
  if (licence.categories.length) parts.push(words.licenceCategories(licence.categories.join(', ')));
  if (licence.expiryDate) parts.push(words.licenceExpiry(formatDate(licence.expiryDate)));
  return parts.join(', ');
}

function vehicleText(vehicle: ContractData['vehicle'], words: ContractWording): string {
  const name = [vehicle.brand, vehicle.model, vehicle.version].filter(Boolean).join(' ');
  return `${name} (${vehicle.year})${vehicle.color ? words.colour(vehicle.color) : ''}`;
}

function locationText(vehicle: ContractData['vehicle']): string {
  const area = [vehicle.locationLabel, vehicle.city].filter(Boolean).join(', ');
  return vehicle.address ? `${area} — ${vehicle.address}` : area;
}

function optionsText(options: ContractData['options'], words: ContractWording): string {
  if (!options.length) return words.noOption;
  return options
    .map((option) => `${words.options[option.code] ?? option.code} (${formatXof(option.amount)})`)
    .join(', ');
}

function cancellationText(
  tiers: ContractData['cancellation']['tiers'],
  words: ContractWording,
): string {
  if (!tiers.length) return words.noRefund;
  const lines = tiers.map(({ refundPercent, minHoursBeforeStart }, index) =>
    (index ? words.nextTier : words.firstTier)(refundPercent, minHoursBeforeStart),
  );
  return [...lines, words.lastTier].join(' ; ');
}

function extraKmText(price: ContractData['price'], words: ContractWording): string {
  if (price.includedKm === null) return words.unlimitedKm;
  const extra = price.extraKmPrice === null ? '' : words.extraKm(formatXof(price.extraKmPrice));
  return `${extra}${words.includedKm(price.includedKm)}`;
}

export function contractVariables(
  data: ContractData,
  meta: DocumentMeta,
  language: ContractLanguage = 'fr',
): Record<string, string> {
  const words = contractWording(language);
  const at = (instant: Date | string) => formatLocalDateTime(instant, data.timezone, language);
  return {
    'contract.number': meta.number,
    'document.number': meta.number,
    'contract.version': String(meta.version),
    'contract.generatedAt': at(meta.generatedAt),
    'booking.reference': data.bookingReference,
    'booking.options': optionsText(data.options, words),
    'renter.fullName': data.renter.fullName,
    'renter.city': data.renter.city ?? words.unknownCity,
    'renter.identityDocument': identityText(data.renter.identityDocument, words),
    'renter.drivingLicence': licenceText(data.renter.drivingLicence, words),
    'owner.fullName': data.owner.fullName,
    'owner.city': data.owner.city ?? words.unknownCity,
    'owner.identityDocument': identityText(data.owner.identityDocument, words),
    'owner.rules': data.ownerRules?.trim() || words.noRules,
    'vehicle.description': vehicleText(data.vehicle, words),
    'vehicle.plateNumber': data.vehicle.plateNumber,
    'vehicle.location': locationText(data.vehicle),
    'period.start': at(data.period.startAt),
    'period.end': at(data.period.endAt),
    'period.days': words.days(data.period.days),
    'price.rental': formatXof(data.price.rentalAmount),
    'price.options': formatXof(data.price.optionsAmount),
    'price.serviceFee': formatXof(data.price.serviceFeeAmount),
    'price.subtotal': formatXof(data.price.subtotal),
    'price.deposit': formatXof(data.price.depositAmount),
    'price.total': formatXof(data.price.totalAmount),
    'price.extraKm': extraKmText(data.price, words),
    'cancellation.policy': words.policies[data.cancellation.policy] ?? data.cancellation.policy,
    'cancellation.rules': cancellationText(data.cancellation.tiers, words),
    'terms.version': data.termsVersion,
  };
}

export interface AmendmentChange {
  field: string;
  label: string;
  before: string;
  after: string;
}

/** MFC-07C §3 : comparaison avec les conditions en vigueur, seulement ce qui change. */
export function amendmentChanges(
  previous: ContractData,
  current: ContractData,
  language: ContractLanguage = 'fr',
): AmendmentChange[] {
  const meta = { number: '', version: 0, generatedAt: new Date(0) };
  const before = contractVariables(previous, meta, language);
  const after = contractVariables(current, meta, language);
  return Object.entries(contractWording(language).changes)
    .filter(([field]) => before[field] !== after[field])
    .map(([field, label]) => ({ field, label, before: before[field], after: after[field] }));
}

export function amendmentVariables(
  amendment: AmendmentData,
  meta: DocumentMeta,
  contract: string,
  language: ContractLanguage = 'fr',
): Record<string, string> {
  const words = contractWording(language);
  const changes = amendmentChanges(amendment.previous, amendment.current, language);
  return {
    ...contractVariables(amendment.current, meta, language),
    'contract.number': contract,
    'amendment.number': String(amendment.sequence),
    'amendment.reason': words.reasons[amendment.kind],
    'amendment.changes': changes.length
      ? changes.map(({ label, before, after }) => words.change(label, before, after)).join('\n')
      : words.noChange,
    'amendment.note': amendment.note?.trim() || words.noNote,
  };
}
