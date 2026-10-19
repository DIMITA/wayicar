import { namesMatch, PersonName } from '../../kyc/domain/kyc-documents';

/** MFC-03B §4 et MFC-02E §4. Les documents d'entreprise (flottes) relèvent de la phase 3. */
export enum VehicleDocumentType {
  Registration = 'REGISTRATION',
  Insurance = 'INSURANCE',
  TechnicalInspection = 'TECHNICAL_INSPECTION',
  RentalAuthorisation = 'RENTAL_AUTHORISATION',
  Mandate = 'MANDATE',
}

/** Statut stocké. Une version validée n'est remplacée qu'à la validation de la suivante. */
export enum VehicleDocumentStatus {
  InReview = 'IN_REVIEW',
  Accepted = 'ACCEPTED',
  Rejected = 'REJECTED',
  Replaced = 'REPLACED',
}

/** Statut affiché (MFC-03B §8), dérivé des dates. */
export enum DocumentValidity {
  Absent = 'ABSENT',
  InReview = 'IN_REVIEW',
  Valid = 'VALID',
  ToRenew = 'TO_RENEW',
  Expired = 'EXPIRED',
  Rejected = 'REJECTED',
}

export interface StoredVehicleDocument {
  id: string;
  type: VehicleDocumentType;
  status: VehicleDocumentStatus;
  /** AAAA-MM-JJ ; l'ordre lexicographique est l'ordre chronologique. */
  expiryDate: string | null;
  createdAt: Date;
}

export type DocumentDateViolation = 'EXPIRED' | 'ISSUED_IN_FUTURE' | 'ISSUED_AFTER_EXPIRY';

const DAY_MS = 86_400_000;

export function daysUntil(today: string, date: string): number {
  return Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS);
}

const isExpired = (document: StoredVehicleDocument, today: string) =>
  !!document.expiryDate && document.expiryDate < today;

export function documentValidity(
  document: StoredVehicleDocument | null,
  today: string,
  reminderDays: number,
): DocumentValidity {
  if (!document) return DocumentValidity.Absent;
  if (document.status === VehicleDocumentStatus.Rejected) return DocumentValidity.Rejected;
  if (isExpired(document, today)) return DocumentValidity.Expired;
  if (document.status === VehicleDocumentStatus.InReview) return DocumentValidity.InReview;
  if (document.expiryDate && daysUntil(today, document.expiryDate) <= reminderDays) {
    return DocumentValidity.ToRenew;
  }
  return DocumentValidity.Valid;
}

export function checkVehicleDocumentDates(
  dates: { issueDate: string | null; expiryDate: string | null },
  today: string,
): DocumentDateViolation[] {
  const { issueDate, expiryDate } = dates;
  const violations: DocumentDateViolation[] = [];
  if (expiryDate && expiryDate < today) violations.push('EXPIRED');
  if (issueDate && issueDate > today) violations.push('ISSUED_IN_FUTURE');
  if (issueDate && expiryDate && issueDate > expiryDate) violations.push('ISSUED_AFTER_EXPIRY');
  return violations;
}

/** Une procuration est obligatoire quand le déposant n'est pas le titulaire (MFC-02E §7). */
export function requiredDocumentTypes(
  configured: VehicleDocumentType[],
  holderIsOwner: boolean,
): VehicleDocumentType[] {
  const required = [...configured];
  if (!holderIsOwner && !required.includes(VehicleDocumentType.Mandate)) {
    required.push(VehicleDocumentType.Mandate);
  }
  return required;
}

export function holderMatches(holderName: string | null, owner: PersonName): boolean {
  if (!holderName?.trim()) return true;
  return namesMatch({ firstName: holderName, lastName: '' }, owner);
}

export interface DocumentGaps {
  missing: VehicleDocumentType[];
  expired: VehicleDocumentType[];
  rejected: VehicleDocumentType[];
  /** Présents mais pas encore validés : suffisent pour soumettre, pas pour publier. */
  inReview: VehicleDocumentType[];
}

export function documentGaps(
  documents: StoredVehicleDocument[],
  required: VehicleDocumentType[],
  today: string,
): DocumentGaps {
  const gaps: DocumentGaps = { missing: [], expired: [], rejected: [], inReview: [] };
  for (const type of required) {
    const ofType = documents.filter((document) => document.type === type);
    const live = ofType.filter(
      (document) =>
        document.status === VehicleDocumentStatus.Accepted ||
        document.status === VehicleDocumentStatus.InReview,
    );
    if (!live.length) {
      const rejected = ofType.some((d) => d.status === VehicleDocumentStatus.Rejected);
      (rejected ? gaps.rejected : gaps.missing).push(type);
    } else if (live.every((document) => isExpired(document, today))) {
      gaps.expired.push(type);
    } else if (
      !live.some((d) => d.status === VehicleDocumentStatus.Accepted && !isExpired(d, today))
    ) {
      gaps.inReview.push(type);
    }
  }
  return gaps;
}

/** Version en vigueur d'un type : la plus récente validée, à défaut la plus récente non remplacée. */
export function currentDocumentOf<T extends StoredVehicleDocument>(
  documents: T[],
  type: VehicleDocumentType,
): T | null {
  const ofType = documents
    .filter((d) => d.type === type && d.status !== VehicleDocumentStatus.Replaced)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return ofType.find((d) => d.status === VehicleDocumentStatus.Accepted) ?? ofType[0] ?? null;
}
