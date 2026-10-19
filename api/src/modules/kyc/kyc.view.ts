import {
  DocumentSide,
  IdentityDocumentKind,
  KycAnomaly,
  KycDocumentStatus,
  KycDocumentType,
  SubmissionGaps,
} from './domain/kyc-documents';
import { KycRejectionReason } from './domain/kyc-dossier';
import { KycStatus } from './domain/kyc-status';
import { KycDocument } from './entities/kyc-document.entity';
import { KycFile } from './entities/kyc-file.entity';
import { KycStatusHistory } from './entities/kyc-status-history.entity';

export interface KycDocumentView {
  id: string;
  type: KycDocumentType;
  kind: IdentityDocumentKind | null;
  status: KycDocumentStatus;
  documentNumberLast4: string | null;
  issuingCountry: string | null;
  nationality: string | null;
  firstName: string | null;
  lastName: string | null;
  birthDate: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  issuingAuthority: string | null;
  categories: string[];
  restrictions: string | null;
  sides: DocumentSide[];
  createdAt: Date;
}

export interface KycFileView {
  status: KycStatus;
  requiredDocuments: KycDocumentType[];
  documents: KycDocumentView[];
  gaps: SubmissionGaps;
  canSubmit: boolean;
  rejection: { code: string; message: string } | null;
  requestedDocuments: KycDocumentType[];
  userMessage: string | null;
  appeal: { allowed: boolean; deadline: Date | null };
  lockedUntil: Date | null;
  submittedAt: Date | null;
  verifiedAt: Date | null;
  expiresOn: string | null;
}

export function toDocumentView(document: KycDocument): KycDocumentView {
  return {
    id: document.id,
    type: document.type,
    kind: document.kind,
    status: document.status,
    documentNumberLast4: document.documentNumberLast4,
    issuingCountry: document.issuingCountry,
    nationality: document.nationality,
    firstName: document.firstName,
    lastName: document.lastName,
    birthDate: document.birthDate,
    issueDate: document.issueDate,
    expiryDate: document.expiryDate,
    issuingAuthority: document.issuingAuthority,
    categories: document.categories,
    restrictions: document.restrictions,
    sides: document.backKey ? ['FRONT', 'BACK'] : ['FRONT'],
    createdAt: document.createdAt,
  };
}

export interface AdminKycSummary {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  status: KycStatus;
  submittedAt: Date | null;
  anomalies: KycAnomaly[];
  overdue: boolean;
}

export interface AdminKycDocumentView extends KycDocumentView {
  images: { side: DocumentSide; mime: string; url: string }[];
}

export interface AdminKycFileView {
  id: string;
  status: KycStatus;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    birthDate: string | null;
    phone: string;
    email: string;
    roles: string[];
  };
  anomalies: KycAnomaly[];
  rejectionReason: KycRejectionReason | null;
  rejectionCount: number;
  appealCount: number;
  appealMessage: string | null;
  requestedDocuments: KycDocumentType[];
  userMessage: string | null;
  lockedUntil: Date | null;
  submittedAt: Date | null;
  decidedAt: Date | null;
  verifiedAt: Date | null;
  expiresOn: string | null;
  documents: AdminKycDocumentView[];
  previousDocuments: AdminKycDocumentView[];
  history: Omit<KycStatusHistory, 'fileId' | 'userId'>[];
}

export function toAdminDocumentView(document: KycDocument): AdminKycDocumentView {
  const images: { side: DocumentSide; mime: string }[] = [
    { side: 'FRONT', mime: document.frontMime },
  ];
  if (document.backMime) images.push({ side: 'BACK', mime: document.backMime });
  return {
    ...toDocumentView(document),
    images: images.map((image) => ({
      ...image,
      url: `/admin/kyc/documents/${document.id}/${image.side}`,
    })),
  };
}

export function toHistoryView(entry: KycStatusHistory) {
  const { fileId: _fileId, userId: _userId, ...view } = entry;
  return view;
}

export function toFileSummary(file: KycFile, overdue: boolean): AdminKycSummary {
  return {
    id: file.id,
    userId: file.userId,
    firstName: file.user?.firstName ?? '',
    lastName: file.user?.lastName ?? '',
    status: file.status,
    submittedAt: file.submittedAt,
    anomalies: file.anomalies,
    overdue,
  };
}
