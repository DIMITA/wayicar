import { ContractRuleError } from './contract-rule-error';

/**
 * Statut d'une version de contrat ou d'avenant (MFC-07A §7, MFC-07B §9, MFC-07C §7).
 * La génération est atomique et propose aussitôt le document à la signature : « En préparation »,
 * « Brouillon » et « Généré » ne sont jamais observables, le premier statut stocké est TO_SIGN.
 */
export enum ContractStatus {
  ToSign = 'TO_SIGN',
  PartiallySigned = 'PARTIALLY_SIGNED',
  /** Toutes les signatures recueillies ; l'archivage (PDF scellé) suit aussitôt. */
  Signed = 'SIGNED',
  /** Contrat signé, scellé et conservé (MFC-07D) : état final normal. */
  Archived = 'ARCHIVED',
  Refused = 'REFUSED',
  Expired = 'EXPIRED',
  Cancelled = 'CANCELLED',
  /** Version obsolète, remplacée par une nouvelle version (MFC-07B SIG-004). */
  Superseded = 'SUPERSEDED',
}

export enum ContractAction {
  SignPartially = 'SIGN_PARTIALLY',
  SignFully = 'SIGN_FULLY',
  Archive = 'ARCHIVE',
  Refuse = 'REFUSE',
  Expire = 'EXPIRE',
  Cancel = 'CANCEL',
  Supersede = 'SUPERSEDE',
}

const S = ContractStatus;
const A = ContractAction;
const PENDING = [S.ToSign, S.PartiallySigned];

const TRANSITIONS: Record<ContractAction, { from: ContractStatus[]; to: ContractStatus }> = {
  [A.SignPartially]: { from: [S.ToSign], to: S.PartiallySigned },
  [A.SignFully]: { from: PENDING, to: S.Signed },
  [A.Archive]: { from: [S.Signed], to: S.Archived },
  [A.Refuse]: { from: PENDING, to: S.Refused },
  [A.Expire]: { from: PENDING, to: S.Expired },
  [A.Cancel]: { from: PENDING, to: S.Cancelled },
  [A.Supersede]: { from: [...PENDING, S.Refused, S.Expired], to: S.Superseded },
};

export function nextContractStatus(from: ContractStatus, action: ContractAction): ContractStatus {
  const transition = TRANSITIONS[action];
  if (!transition.from.includes(from)) {
    throw new ContractRuleError('CONTRACT_TRANSITION_FORBIDDEN', { from, action });
  }
  return transition.to;
}

export const isSigned = (status: ContractStatus) => status === S.Signed || status === S.Archived;

export const isPendingSignature = (status: ContractStatus) => PENDING.includes(status);

/** Version courante de son document (contrat ou avenant n), quel que soit son sort. */
export const isActiveVersion = (status: ContractStatus) => status !== S.Superseded;

/** L'échéance de signature s'applique à la lecture, même si le balayage n'est pas encore passé. */
export function effectiveStatus(
  document: { status: ContractStatus; signatureDeadline: Date },
  now: Date,
): ContractStatus {
  if (isPendingSignature(document.status) && now >= document.signatureDeadline) return S.Expired;
  return document.status;
}
