import { InspectionRuleError } from './inspection-rule-error';

/** Statuts de MFC-08A §7 et MFC-08B §7 (« Litige ouvert » : DISPUTED, état de sortie). */
export enum InspectionStatus {
  Draft = 'DRAFT',
  PendingSignatures = 'PENDING_SIGNATURES',
  Validated = 'VALIDATED',
  Refused = 'REFUSED',
  Disputed = 'DISPUTED',
  Archived = 'ARCHIVED',
}

export enum InspectionParty {
  Renter = 'RENTER',
  Owner = 'OWNER',
}

export interface SigningState {
  status: InspectionStatus;
  /** Incrémentée à chaque modification : on signe la version affichée, pas une autre. */
  version: number;
  signedBy: InspectionParty[];
}

const LOCKED: readonly InspectionStatus[] = [
  InspectionStatus.Validated,
  InspectionStatus.Disputed,
  InspectionStatus.Archived,
];

export const isLocked = (status: InspectionStatus) => LOCKED.includes(status);

export function assertEditable(status: InspectionStatus): void {
  if (isLocked(status)) throw new InspectionRuleError('INSPECTION_LOCKED');
}

export function afterEdit(state: SigningState): SigningState {
  assertEditable(state.status);
  return { status: InspectionStatus.Draft, version: state.version + 1, signedBy: [] };
}

export function sign(
  state: SigningState,
  attempt: { party: InspectionParty; version: number; missing: readonly string[] },
): SigningState {
  assertEditable(state.status);
  if (attempt.version !== state.version) {
    throw new InspectionRuleError('INSPECTION_VERSION_CHANGED', { version: state.version });
  }
  if (attempt.missing.length) {
    throw new InspectionRuleError('INSPECTION_INCOMPLETE', { missing: attempt.missing });
  }
  if (state.signedBy.includes(attempt.party)) {
    throw new InspectionRuleError('INSPECTION_ALREADY_SIGNED');
  }
  const signedBy = [...state.signedBy, attempt.party];
  return {
    status: signedBy.length === 2 ? InspectionStatus.Validated : InspectionStatus.PendingSignatures,
    version: state.version,
    signedBy,
  };
}

/** « Validation refusée » (MFC-08A §7) : la saisie reprend, les signatures sont effacées. */
export function refuse(state: SigningState): SigningState {
  assertEditable(state.status);
  return { status: InspectionStatus.Refused, version: state.version, signedBy: [] };
}
