import { ContractRuleError } from './contract-rule-error';
import { ContractAction, ContractStatus, isSigned } from './contract-status';

/** Signataires obligatoires d'un contrat de location et de ses avenants (MFC-07B §6). */
export enum ContractParty {
  Renter = 'RENTER',
  Owner = 'OWNER',
}

export const REQUIRED_SIGNERS: readonly ContractParty[] = [
  ContractParty.Renter,
  ContractParty.Owner,
];

export interface SignAttempt {
  /** Statut effectif (échéance appliquée). */
  status: ContractStatus;
  party: ContractParty;
  signedParties: ContractParty[];
  documentSha256: string;
  /** Empreinte de la version que le signataire a consultée. */
  presentedSha256: string;
  consent: boolean;
}

/** Statuts qui interdisent toute action de signature, avec le code d'erreur du cahier. */
function assertOpen(status: ContractStatus): void {
  if (status === ContractStatus.Superseded) {
    throw new ContractRuleError('CONTRACT_VERSION_OBSOLETE');
  }
  if (status === ContractStatus.Expired) throw new ContractRuleError('CONTRACT_SIGNATURE_EXPIRED');
  if (isSigned(status)) throw new ContractRuleError('CONTRACT_ALREADY_SIGNED');
  if (status === ContractStatus.Refused || status === ContractStatus.Cancelled) {
    throw new ContractRuleError('CONTRACT_NOT_SIGNABLE', { status });
  }
}

/** MFC-07B §8 et SIG-003, SIG-004 : seule la version active, dans le délai, se signe. */
export function assertCanSign(attempt: SignAttempt): void {
  assertOpen(attempt.status);
  if (attempt.signedParties.includes(attempt.party)) {
    throw new ContractRuleError('CONTRACT_ALREADY_SIGNED');
  }
  if (!attempt.consent) throw new ContractRuleError('CONTRACT_CONSENT_REQUIRED');
  if (attempt.presentedSha256.toLowerCase() !== attempt.documentSha256) {
    throw new ContractRuleError('CONTRACT_DOCUMENT_MISMATCH');
  }
}

/** La partie peut encore agir sur le document : demander un code, signer ou refuser. */
export function assertAwaitingSignature(
  status: ContractStatus,
  party: ContractParty,
  signedParties: ContractParty[],
): void {
  assertOpen(status);
  if (signedParties.includes(party)) throw new ContractRuleError('CONTRACT_ALREADY_SIGNED');
}

export function missingSigners(signedParties: ContractParty[]): ContractParty[] {
  return REQUIRED_SIGNERS.filter((party) => !signedParties.includes(party));
}

/** Transition après une signature : signé seulement quand toutes les parties ont signé. */
export function signatureAction(signedParties: ContractParty[]): ContractAction {
  return missingSigners(signedParties).length === 0
    ? ContractAction.SignFully
    : ContractAction.SignPartially;
}

/**
 * Texte exact du consentement, conservé avec chaque signature (MFC-07G §4) et affiché par l'app
 * avant la signature : il désigne la version et l'empreinte du document lu.
 */
export function consentText(document: { number: string; version: number; sha256: string }): string {
  return `J’ai lu le document ${document.number} (version ${document.version}, empreinte SHA-256 ${document.sha256}) et j’accepte de le signer électroniquement.`;
}
