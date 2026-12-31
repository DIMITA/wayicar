import { amendmentChanges, AmendmentChange } from './domain/contract-data';
import {
  ContractAccess,
  ContractPermission,
  isAllowed,
  isStaffAccess,
  ProofLevel,
} from './domain/contract-access';
import { consentText, ContractParty, missingSigners } from './domain/contract-signing';
import { ContractStatus, isPendingSignature, isSigned } from './domain/contract-status';
import { ContractDocument } from './entities/contract-document.entity';
import { ContractEvent } from './entities/contract-event.entity';
import { ContractSignature } from './entities/contract-signature.entity';
import { Contract } from './entities/contract.entity';

export type DocumentAction = 'SIGN' | 'REFUSE' | 'DOWNLOAD' | 'RESEND' | 'REGENERATE' | 'CANCEL';

const PARTY_OF: Partial<Record<ContractAccess, ContractParty>> = {
  [ContractAccess.Renter]: ContractParty.Renter,
  [ContractAccess.Owner]: ContractParty.Owner,
};

/** Actions proposées à l'utilisateur courant : l'app affiche les boutons d'après cette liste. */
export function documentActions(
  document: ContractDocument,
  status: ContractStatus,
  access: ContractAccess,
  signed: ContractParty[],
): DocumentAction[] {
  const actions: DocumentAction[] = ['DOWNLOAD'];
  const party = PARTY_OF[access];
  const pending = isPendingSignature(status);
  if (party && pending && !signed.includes(party)) actions.push('SIGN', 'REFUSE');
  const reopenable =
    pending || status === ContractStatus.Expired || status === ContractStatus.Refused;
  if (reopenable && isAllowed(access, ContractPermission.Resend)) actions.push('RESEND');
  if (reopenable && isAllowed(access, ContractPermission.Regenerate)) actions.push('REGENERATE');
  if (pending && isAllowed(access, ContractPermission.Cancel)) actions.push('CANCEL');
  return actions;
}

export function signatureView(signature: ContractSignature, level: ProofLevel) {
  return {
    party: signature.party,
    signerName: signature.signerName,
    signedAt: signature.signedAt,
    level: signature.level,
    authenticationMethod: signature.authenticationMethod,
    documentSha256: signature.documentSha256,
    ...(level === ProofLevel.Detailed && {
      signerId: signature.signerId,
      phoneMasked: signature.phoneMasked,
      otpVerifiedAt: signature.otpVerifiedAt,
      ipMasked: signature.ipMasked,
      userAgent: signature.userAgent,
      sessionId: signature.sessionId,
      consentText: signature.consentText,
    }),
  };
}

export function documentSummary(
  document: ContractDocument,
  status: ContractStatus,
  access: ContractAccess,
  signatures: ContractSignature[],
) {
  const signed = signatures.map((signature) => signature.party);
  return {
    id: document.id,
    contractId: document.contractId,
    bookingId: document.bookingId,
    bookingReference: document.data.bookingReference,
    kind: document.kind,
    sequence: document.sequence,
    version: document.version,
    number: document.number,
    title: document.title,
    language: document.language,
    status,
    sha256: document.sha256,
    signedSha256: document.signedSha256,
    sizeBytes: document.sizeBytes,
    generatedAt: document.generatedAt,
    generationReason: document.generationReason,
    signatureDeadline: document.signatureDeadline,
    signatures: signatures.map((signature) => ({
      party: signature.party,
      signerName: signature.signerName,
      signedAt: signature.signedAt,
    })),
    awaiting: isPendingSignature(status) ? missingSigners(signed) : [],
    signedAt: document.signedAt,
    sealedAt: document.sealedAt,
    refusedAt: document.refusedAt,
    refusalReason: document.refusalReason,
    expiredAt:
      status === ContractStatus.Expired ? (document.expiredAt ?? document.signatureDeadline) : null,
    cancelledAt: document.cancelledAt,
    supersededAt: document.supersededAt,
    retentionUntil: document.retentionUntil,
    integrityStatus: document.integrityStatus,
    role: access,
    actions: documentActions(document, status, access, signed),
  };
}

/** Détail d'un document : texte rendu (prévisualisation) et comparaison pour un avenant. */
export function documentDetail(
  document: ContractDocument,
  status: ContractStatus,
  access: ContractAccess,
  signatures: ContractSignature[],
  versions: ContractDocument[],
  signature: { otpRequired: boolean },
) {
  const changes: AmendmentChange[] | null = document.amendment
    ? amendmentChanges(document.amendment.previous, document.data)
    : null;
  return {
    ...documentSummary(document, status, access, signatures),
    sections: document.sections,
    templateVersion: document.templateVersion,
    /** Ce que la signature exige : le texte à afficher tel quel avant la case de consentement. */
    signature: { otpRequired: signature.otpRequired, consentText: consentText(document) },
    amendment: document.amendment
      ? {
          kind: document.amendment.kind,
          note: document.amendment.note,
          previousDocumentId: document.amendment.previousDocumentId,
          changes,
        }
      : null,
    versions: versions.map((version) => ({
      id: version.id,
      version: version.version,
      status: version.status,
      generatedAt: version.generatedAt,
      generationReason: version.generationReason,
      sha256: version.sha256,
    })),
    ...(isStaffAccess(access) && {
      generatedById: document.generatedById,
      generationComment: document.generationComment,
      cancellationReason: document.cancellationReason,
    }),
  };
}

export function contractView(
  contract: Contract,
  documents: {
    document: ContractDocument;
    status: ContractStatus;
    signatures: ContractSignature[];
  }[],
  access: ContractAccess,
) {
  const items = documents.map(({ document, status, signatures }) =>
    documentSummary(document, status, access, signatures),
  );
  const initial = items.find((item) => item.sequence === 0);
  return {
    id: contract.id,
    number: contract.number,
    bookingId: contract.bookingId,
    status: initial?.status ?? null,
    fullySigned:
      !!initial &&
      documents.every(
        ({ status, document }) => isSigned(status) && document.integrityStatus !== 'ANOMALY',
      ),
    generationError: contract.generationError,
    role: access,
    documents: items,
    createdAt: contract.createdAt,
  };
}

const SIMPLIFIED_EVENTS = new Set([
  'GENERATED',
  'VIEWED',
  'DOWNLOADED',
  'SIGNED',
  'FULLY_SIGNED',
  'ARCHIVED',
  'REFUSED',
  'EXPIRED',
  'CANCELLED',
  'SUPERSEDED',
]);

/**
 * Dossier de preuve (MFC-07G §4) : identification, parties, signatures, empreintes avant et après
 * signature, horodatages, journal. Version simplifiée pour les parties et le support (RM-05).
 */
export function proofView(
  document: ContractDocument,
  status: ContractStatus,
  signatures: ContractSignature[],
  events: ContractEvent[],
  level: ProofLevel,
) {
  const detailed = level === ProofLevel.Detailed;
  return {
    level,
    document: {
      id: document.id,
      contractId: document.contractId,
      number: document.number,
      kind: document.kind,
      version: document.version,
      bookingId: document.bookingId,
      bookingReference: document.data.bookingReference,
      templateId: document.templateId,
      templateVersion: document.templateVersion,
      generatedAt: document.generatedAt,
      status,
    },
    parties: {
      renter: {
        userId: detailed ? document.renterId : undefined,
        fullName: document.data.renter.fullName,
        identityVerified: !!document.data.renter.identityDocument,
      },
      owner: {
        userId: detailed ? document.ownerId : undefined,
        fullName: document.data.owner.fullName,
        identityVerified: !!document.data.owner.identityDocument,
      },
    },
    integrity: {
      algorithm: 'SHA-256',
      presentedSha256: document.sha256,
      signedSha256: document.signedSha256,
      status: document.integrityStatus,
      checkedAt: document.integrityCheckedAt,
    },
    signatures: signatures.map((signature) => signatureView(signature, level)),
    timestamps: {
      generatedAt: document.generatedAt,
      signedAt: document.signedAt,
      sealedAt: document.sealedAt,
      signatureDeadline: document.signatureDeadline,
    },
    retentionUntil: document.retentionUntil,
    events: events
      .filter((event) => detailed || SIMPLIFIED_EVENTS.has(event.type))
      .map((event) => ({
        type: event.type,
        actorRole: event.actorRole,
        occurredAt: event.occurredAt,
        ...(detailed && {
          actorId: event.actorId,
          ipMasked: event.ipMasked,
          details: event.details,
        }),
      })),
  };
}
