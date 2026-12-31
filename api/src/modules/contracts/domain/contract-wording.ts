import type { AmendmentKind } from './contract-data';

/** Langues dans lesquelles Wayicar sait rédiger un contrat (MFC-07A « selon le pays et la langue »). */
export const CONTRACT_LANGUAGES = ['fr', 'en'] as const;
export type ContractLanguage = (typeof CONTRACT_LANGUAGES)[number];

export const isContractLanguage = (value: string): value is ContractLanguage =>
  (CONTRACT_LANGUAGES as readonly string[]).includes(value);

/**
 * Les deux parties signent le même document : une autre langue que celle de la plateforme n'est
 * retenue que si toutes deux l'ont choisie.
 */
export function contractLanguage(
  preferences: { renter: string; owner: string },
  fallback: ContractLanguage,
): ContractLanguage {
  const { renter, owner } = preferences;
  return renter === owner && isContractLanguage(renter) ? renter : fallback;
}

export interface ContractWording {
  identityKinds: Record<string, string>;
  otherIdentity: string;
  endingWith: (last4: string) => string;
  licence: string;
  licenceCategories: (categories: string) => string;
  licenceExpiry: (date: string) => string;
  options: Record<string, string>;
  noOption: string;
  policies: Record<string, string>;
  reasons: Record<AmendmentKind, string>;
  dateTime: (date: string, time: string) => string;
  colour: (colour: string) => string;
  noRefund: string;
  firstTier: (percent: number, hours: number) => string;
  nextTier: (percent: number, hours: number) => string;
  lastTier: string;
  unlimitedKm: string;
  extraKm: (price: string) => string;
  includedKm: (km: number) => string;
  days: (days: number) => string;
  noRules: string;
  unknownCity: string;
  /** Lignes comparées par un avenant, par variable. */
  changes: Record<string, string>;
  change: (label: string, before: string, after: string) => string;
  noChange: string;
  noNote: string;
  certificate: {
    title: string;
    method: string;
    fingerprint: (sha256: string) => string;
    sealed: (at: string) => string;
    parties: Record<'RENTER' | 'OWNER', string>;
    authentication: Record<string, string>;
    signedOn: (local: string, utc: string) => string;
    authenticated: (method: string) => string;
    phone: (masked: string) => string;
    ip: (masked: string) => string;
    signedFingerprint: (sha256: string) => string;
  };
}

const FRENCH: ContractWording = {
  identityKinds: {
    NATIONAL_ID: 'Carte nationale d’identité',
    PASSPORT: 'Passeport',
    RESIDENCE_PERMIT: 'Titre de séjour',
  },
  otherIdentity: 'Pièce d’identité',
  endingWith: (last4) => ` n° se terminant par ${last4}`,
  licence: 'Permis de conduire',
  licenceCategories: (categories) => `catégorie(s) ${categories}`,
  licenceExpiry: (date) => `valable jusqu’au ${date}`,
  options: {
    DELIVERY: 'Livraison du véhicule',
    CHILD_SEAT: 'Siège enfant',
    ROOF_RACK: 'Galerie de toit',
    BIKE_RACK: 'Porte-vélos',
    SNOW_CHAINS: 'Chaînes',
    ADDITIONAL_DRIVER: 'Conducteur supplémentaire',
    FULL_TANK: 'Plein de carburant',
    PREMIUM_CLEANING: 'Nettoyage premium',
  },
  noOption: 'Aucune',
  policies: { FLEXIBLE: 'Flexible', MODERATE: 'Modérée', STRICT: 'Stricte' },
  reasons: {
    MODIFICATION: 'Modification de la réservation',
    EXTENSION: 'Prolongation de la location',
    ADMIN: 'Décision administrative',
  },
  dateTime: (date, time) => `${date} à ${time}`,
  colour: (colour) => `, couleur ${colour}`,
  noRefund: 'Aucun remboursement de la location en cas d’annulation.',
  firstTier: (percent, hours) =>
    `${percent} % de la location remboursés pour une annulation au moins ${hours} h avant le départ`,
  nextTier: (percent, hours) => `${percent} % au moins ${hours} h avant`,
  lastTier: 'aucun remboursement en deçà.',
  unlimitedKm: 'Kilométrage illimité',
  extraKm: (price) => `${price} par km au-delà de `,
  includedKm: (km) => `${km} km inclus`,
  days: (days) => `${days} jour(s)`,
  noRules: 'Aucune règle particulière',
  unknownCity: 'Non renseignée',
  changes: {
    'period.start': 'Début de location',
    'period.end': 'Fin de location',
    'period.days': 'Durée',
    'booking.options': 'Options',
    'price.rental': 'Montant de la location',
    'price.options': 'Montant des options',
    'price.serviceFee': 'Frais de service',
    'price.deposit': 'Caution',
    'price.total': 'Total payé par le locataire',
  },
  change: (label, before, after) => `• ${label} : ${before} → ${after}`,
  noChange: 'Aucune modification des conditions financières ou de la période.',
  noNote: 'Aucune',
  certificate: {
    title: 'Certificat de signature électronique',
    method:
      'Signature électronique simple : consentement explicite de chaque partie, authentifiée par son compte Wayicar et un code à usage unique, horodatage par le serveur Wayicar.',
    fingerprint: (sha256) => `Empreinte SHA-256 du document signé : ${sha256}`,
    sealed: (at) => `Scellé le ${at} (UTC).`,
    parties: { RENTER: 'Locataire', OWNER: 'Propriétaire' },
    authentication: {
      SMS_OTP: 'code à usage unique envoyé par SMS',
      SESSION: 'session authentifiée',
    },
    signedOn: (local, utc) => `signé le ${local} (${utc} UTC)`,
    authenticated: (method) => `authentification : ${method}`,
    phone: (masked) => `téléphone ${masked}`,
    ip: (masked) => `adresse IP ${masked}`,
    signedFingerprint: (sha256) => `empreinte signée ${sha256}`,
  },
};

const ENGLISH: ContractWording = {
  identityKinds: {
    NATIONAL_ID: 'National identity card',
    PASSPORT: 'Passport',
    RESIDENCE_PERMIT: 'Residence permit',
  },
  otherIdentity: 'Identity document',
  endingWith: (last4) => ` number ending in ${last4}`,
  licence: 'Driving licence',
  licenceCategories: (categories) => `categories ${categories}`,
  licenceExpiry: (date) => `valid until ${date}`,
  options: {
    DELIVERY: 'Vehicle delivery',
    CHILD_SEAT: 'Child seat',
    ROOF_RACK: 'Roof rack',
    BIKE_RACK: 'Bike rack',
    SNOW_CHAINS: 'Snow chains',
    ADDITIONAL_DRIVER: 'Additional driver',
    FULL_TANK: 'Full tank',
    PREMIUM_CLEANING: 'Premium cleaning',
  },
  noOption: 'None',
  policies: { FLEXIBLE: 'Flexible', MODERATE: 'Moderate', STRICT: 'Strict' },
  reasons: {
    MODIFICATION: 'Change to the booking',
    EXTENSION: 'Extension of the rental',
    ADMIN: 'Administrative decision',
  },
  dateTime: (date, time) => `${date} at ${time}`,
  colour: (colour) => `, colour ${colour}`,
  noRefund: 'The rental is not refunded if the booking is cancelled.',
  firstTier: (percent, hours) =>
    `${percent}% of the rental refunded when cancelled at least ${hours} h before departure`,
  nextTier: (percent, hours) => `${percent}% at least ${hours} h before`,
  lastTier: 'no refund after that.',
  unlimitedKm: 'Unlimited mileage',
  extraKm: (price) => `${price} per km beyond `,
  includedKm: (km) => `${km} km included`,
  days: (days) => `${days} day(s)`,
  noRules: 'No specific rule',
  unknownCity: 'Not provided',
  changes: {
    'period.start': 'Start of rental',
    'period.end': 'End of rental',
    'period.days': 'Duration',
    'booking.options': 'Options',
    'price.rental': 'Rental amount',
    'price.options': 'Options amount',
    'price.serviceFee': 'Service fee',
    'price.deposit': 'Deposit',
    'price.total': 'Total paid by the renter',
  },
  change: (label, before, after) => `• ${label}: ${before} → ${after}`,
  noChange: 'No change to the financial terms or to the period.',
  noNote: 'None',
  certificate: {
    title: 'Electronic signature certificate',
    method:
      'Simple electronic signature: explicit consent of each party, authenticated by their Wayicar account and a one-time code, timestamped by the Wayicar server.',
    fingerprint: (sha256) => `SHA-256 fingerprint of the signed document: ${sha256}`,
    sealed: (at) => `Sealed on ${at} (UTC).`,
    parties: { RENTER: 'Renter', OWNER: 'Owner' },
    authentication: {
      SMS_OTP: 'one-time code sent by SMS',
      SESSION: 'authenticated session',
    },
    signedOn: (local, utc) => `signed on ${local} (${utc} UTC)`,
    authenticated: (method) => `authentication: ${method}`,
    phone: (masked) => `phone ${masked}`,
    ip: (masked) => `IP address ${masked}`,
    signedFingerprint: (sha256) => `signed fingerprint ${sha256}`,
  },
};

const WORDINGS: Record<ContractLanguage, ContractWording> = { fr: FRENCH, en: ENGLISH };

export const contractWording = (language: ContractLanguage): ContractWording => WORDINGS[language];
