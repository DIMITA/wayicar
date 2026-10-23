import { DisputeRuleError } from './dispute-rule-error';
import { DisputeStatus as S } from './dispute-status';

/** Types de preuves de MFC-11B §4. */
export enum EvidenceKind {
  Photo = 'PHOTO',
  Video = 'VIDEO',
  Document = 'DOCUMENT',
  /** Factures et devis. */
  Invoice = 'INVOICE',
  Receipt = 'RECEIPT',
  /** Capture d'une conversation. */
  Conversation = 'CONVERSATION',
  ExpertReport = 'EXPERT_REPORT',
  Insurance = 'INSURANCE',
  /** Rattachés par la plateforme à l'ouverture (MFC-11B §3 « import »). */
  Contract = 'CONTRACT',
  Inspection = 'INSPECTION',
  Payment = 'PAYMENT',
}

export const LINKED_KINDS: readonly EvidenceKind[] = [
  EvidenceKind.Contract,
  EvidenceKind.Inspection,
  EvidenceKind.Payment,
];

/** Statuts de MFC-11B §7. */
export enum EvidenceStatus {
  Pending = 'PENDING',
  Validated = 'VALIDATED',
  Rejected = 'REJECTED',
  Archived = 'ARCHIVED',
  Deleted = 'DELETED',
}

export type FileFormat = 'IMAGE' | 'VIDEO' | 'PDF';

export interface EvidenceLimits {
  imageMaxBytes: number;
  videoMaxBytes: number;
  documentMaxBytes: number;
  maxPerDispute: number;
}

const FORMATS: Partial<Record<EvidenceKind, readonly FileFormat[]>> = {
  [EvidenceKind.Photo]: ['IMAGE'],
  [EvidenceKind.Video]: ['VIDEO'],
};
const DOCUMENT_FORMATS: readonly FileFormat[] = ['IMAGE', 'PDF'];

/** Pièces acceptées pendant l'instruction et un recours ; plus une fois la recommandation émise. */
const EVIDENCE_STATUSES: readonly S[] = [
  S.Open,
  S.ToQualify,
  S.Investigating,
  S.AwaitingInfo,
  S.Mediation,
  S.Appealed,
];

export function assertUpload(input: {
  kind: EvidenceKind;
  format: FileFormat;
  bytes: number;
  count: number;
  duplicate: boolean;
  status: S;
  limits: EvidenceLimits;
}): void {
  const { kind, format, limits } = input;
  if (!EVIDENCE_STATUSES.includes(input.status))
    throw new DisputeRuleError('DISPUTE_CLOSED_FOR_EVIDENCE');
  if (LINKED_KINDS.includes(kind))
    throw new DisputeRuleError('DISPUTE_EVIDENCE_KIND_INVALID', { kind });
  if (!(FORMATS[kind] ?? DOCUMENT_FORMATS).includes(format)) {
    throw new DisputeRuleError('DISPUTE_EVIDENCE_FORMAT_MISMATCH', { kind, format });
  }
  const maxBytes = {
    IMAGE: limits.imageMaxBytes,
    VIDEO: limits.videoMaxBytes,
    PDF: limits.documentMaxBytes,
  }[format];
  if (input.bytes > maxBytes)
    throw new DisputeRuleError('DISPUTE_EVIDENCE_TOO_LARGE', { maxBytes });
  if (input.count >= limits.maxPerDispute) {
    throw new DisputeRuleError('DISPUTE_EVIDENCE_LIMIT', { max: limits.maxPerDispute });
  }
  if (input.duplicate) throw new DisputeRuleError('DISPUTE_EVIDENCE_DUPLICATE');
}

export function assertReviewable(status: EvidenceStatus): void {
  if (status !== EvidenceStatus.Pending)
    throw new DisputeRuleError('DISPUTE_EVIDENCE_NOT_PENDING', { status });
}

export function assertRemovable(input: {
  status: EvidenceStatus;
  uploadedById: string | null;
  actorId: string;
  staff: boolean;
}): void {
  if (input.status === EvidenceStatus.Deleted)
    throw new DisputeRuleError('DISPUTE_EVIDENCE_DELETED');
  if (input.status === EvidenceStatus.Validated || input.status === EvidenceStatus.Archived) {
    throw new DisputeRuleError('DISPUTE_EVIDENCE_IMMUTABLE');
  }
  if (!input.staff && input.uploadedById !== input.actorId) {
    throw new DisputeRuleError('DISPUTE_EVIDENCE_NOT_OWNER');
  }
}
