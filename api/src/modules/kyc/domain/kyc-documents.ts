export enum KycDocumentType {
  Identity = 'IDENTITY',
  DrivingLicence = 'DRIVING_LICENCE',
  Selfie = 'SELFIE',
}

/** MFC-02A : CNI, passeport, carte de séjour. */
export enum IdentityDocumentKind {
  NationalId = 'NATIONAL_ID',
  Passport = 'PASSPORT',
  ResidencePermit = 'RESIDENCE_PERMIT',
}

/** Une nouvelle version d'un document passe l'ancienne en REPLACED : l'historique est conservé (MFC-02H §6). */
export enum KycDocumentStatus {
  Draft = 'DRAFT',
  InReview = 'IN_REVIEW',
  Accepted = 'ACCEPTED',
  Rejected = 'REJECTED',
  Replaced = 'REPLACED',
}

export type DocumentSide = 'FRONT' | 'BACK';

export type DateViolation = 'EXPIRED' | 'ISSUED_IN_FUTURE' | 'ISSUED_AFTER_EXPIRY';

export type KycAnomaly =
  | 'NAME_MISMATCH_PROFILE'
  | 'BIRTH_DATE_MISMATCH_PROFILE'
  | 'NAME_MISMATCH_LICENCE'
  | 'DUPLICATE_DOCUMENT';

export interface RequiredDocumentsPolicy {
  driver: KycDocumentType[];
  owner: KycDocumentType[];
}

export function requiredSides(type: KycDocumentType, kind?: IdentityDocumentKind): DocumentSide[] {
  const singleSided =
    type === KycDocumentType.Selfie ||
    (type === KycDocumentType.Identity && kind === IdentityDocumentKind.Passport);
  return singleSided ? ['FRONT'] : ['FRONT', 'BACK'];
}

/** Dates au format AAAA-MM-JJ : l'ordre lexicographique est l'ordre chronologique. */
export function checkDocumentDates(
  dates: { issueDate: string | null; expiryDate: string },
  today: string,
): DateViolation[] {
  const violations: DateViolation[] = [];
  if (dates.expiryDate < today) violations.push('EXPIRED');
  if (dates.issueDate && dates.issueDate > today) violations.push('ISSUED_IN_FUTURE');
  if (dates.issueDate && dates.issueDate > dates.expiryDate) violations.push('ISSUED_AFTER_EXPIRY');
  return violations;
}

export function hasRequiredLicenceCategory(categories: string[], required: string[]): boolean {
  const held = new Set(categories.map((category) => category.trim().toUpperCase()));
  return required.some((category) => held.has(category.toUpperCase()));
}

/** Un compte sans rôle conducteur ni propriétaire relève du minimum propriétaire. */
export function requiredDocumentsFor(
  roles: string[],
  policy: RequiredDocumentsPolicy,
): KycDocumentType[] {
  const lists = [
    roles.includes('DRIVER') ? policy.driver : [],
    roles.includes('OWNER') ? policy.owner : [],
  ];
  const union = [...new Set(lists.flat())];
  const ordered = Object.values(KycDocumentType).filter((type) => union.includes(type));
  return ordered.length ? ordered : policy.owner;
}

export interface CurrentDocument {
  type: KycDocumentType;
  status: KycDocumentStatus;
  expiryDate: string | null;
}

export interface SubmissionGaps {
  missing: KycDocumentType[];
  expired: KycDocumentType[];
  toReplace: KycDocumentType[];
}

export function submissionGaps(
  current: CurrentDocument[],
  required: KycDocumentType[],
  today: string,
): SubmissionGaps {
  const gaps: SubmissionGaps = { missing: [], expired: [], toReplace: [] };
  for (const type of required) {
    const document = current.find((candidate) => candidate.type === type);
    if (!document) gaps.missing.push(type);
    else if (document.status === KycDocumentStatus.Rejected) gaps.toReplace.push(type);
    else if (document.expiryDate && document.expiryDate < today) gaps.expired.push(type);
  }
  return gaps;
}

/**
 * Pièce qu'un compte déjà vérifié peut ajouter ou remplacer (nouveau rôle) : jamais une pièce
 * validée ou en cours d'examen.
 */
export function canSupplement(
  current: Pick<CurrentDocument, 'type' | 'status'>[],
  type: KycDocumentType,
): boolean {
  const locked = [KycDocumentStatus.Accepted, KycDocumentStatus.InReview];
  return !current.some((document) => document.type === type && locked.includes(document.status));
}

export interface PersonName {
  firstName: string;
  lastName: string;
}

/** Comparaison tolérante : casse, accents, tirets et ordre prénom / nom. */
export function namesMatch(a: PersonName, b: PersonName): boolean {
  const left = nameTokens(a);
  const right = nameTokens(b);
  return left.length === right.length && left.every((token, i) => token === right[i]);
}

function nameTokens({ firstName, lastName }: PersonName): string[] {
  return `${firstName} ${lastName}`
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .sort();
}

export interface AnomalyInput {
  profile: PersonName & { birthDate: string | null };
  identity: PersonName & { birthDate: string | null };
  licence: PersonName | null;
  duplicateDocument: boolean;
}

/** Les incohérences orientent vers la revue manuelle ; elles ne refusent pas d'office. */
export function detectAnomalies(input: AnomalyInput): KycAnomaly[] {
  const anomalies: KycAnomaly[] = [];
  if (!namesMatch(input.profile, input.identity)) anomalies.push('NAME_MISMATCH_PROFILE');
  if (
    input.profile.birthDate &&
    input.identity.birthDate &&
    input.profile.birthDate !== input.identity.birthDate
  ) {
    anomalies.push('BIRTH_DATE_MISMATCH_PROFILE');
  }
  if (input.licence && !namesMatch(input.licence, input.identity)) {
    anomalies.push('NAME_MISMATCH_LICENCE');
  }
  if (input.duplicateDocument) anomalies.push('DUPLICATE_DOCUMENT');
  return anomalies;
}

export function dossierExpiry(expiryDates: (string | null)[]): string | null {
  const dates = expiryDates.filter((date): date is string => !!date).sort();
  return dates[0] ?? null;
}
