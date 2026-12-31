import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { ContractRuleError } from './domain/contract-rule-error';

type Details = Record<string, unknown>;

const RULE_ERRORS: Record<string, { status: HttpStatus; message: string }> = {
  CONTRACT_TRANSITION_FORBIDDEN: {
    status: HttpStatus.CONFLICT,
    message: "Cette action n'est pas possible au statut actuel du document.",
  },
  CONTRACT_VERSION_OBSOLETE: {
    status: HttpStatus.CONFLICT,
    message:
      'Cette version du document a été remplacée. Relisez la version en vigueur avant de signer.',
  },
  CONTRACT_SIGNATURE_EXPIRED: {
    status: HttpStatus.CONFLICT,
    message:
      'Le délai de signature est dépassé. Contactez le support Wayicar pour recevoir une nouvelle invitation.',
  },
  CONTRACT_NOT_SIGNABLE: {
    status: HttpStatus.CONFLICT,
    message: 'Ce document ne peut plus être signé.',
  },
  CONTRACT_ALREADY_SIGNED: {
    status: HttpStatus.CONFLICT,
    message: 'Vous avez déjà signé ce document.',
  },
  CONTRACT_CONSENT_REQUIRED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Cochez la case de consentement pour signer le document.',
  },
  CONTRACT_DOCUMENT_MISMATCH: {
    status: HttpStatus.CONFLICT,
    message:
      'Le document affiché ne correspond pas à la version à signer. Rechargez-le avant de signer.',
  },
  CONTRACT_DATA_INCOMPLETE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Des informations obligatoires manquent pour établir le contrat.',
  },
  CONTRACT_DATA_INCONSISTENT: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message:
      'Les données de la réservation sont incohérentes : le contrat ne peut pas être établi.',
  },
  CONTRACT_TEMPLATE_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Le modèle contient des variables inconnues ou omet des variables obligatoires.',
  },
  CONTRACT_TEMPLATE_TRANSITION_FORBIDDEN: {
    status: HttpStatus.CONFLICT,
    message: "Cette action n'est pas possible au statut actuel du modèle.",
  },
  CONTRACT_TEMPLATE_LOCKED: {
    status: HttpStatus.CONFLICT,
    message: 'Seul un brouillon se modifie. Créez une nouvelle version du modèle.',
  },
};

/** Traduit une violation de règle du domaine en erreur HTTP. */
export function applyContractRule<T>(rule: () => T): T {
  try {
    return rule();
  } catch (error) {
    if (!(error instanceof ContractRuleError)) throw error;
    throw ruleError(error);
  }
}

/** Variante asynchrone de applyContractRule. */
export async function withContractRules<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (!(error instanceof ContractRuleError)) throw error;
    throw ruleError(error);
  }
}

export function ruleError(error: ContractRuleError): DomainError {
  const known = RULE_ERRORS[error.code];
  if (!known) return new DomainError(error.code, error.code, HttpStatus.CONFLICT, error.details);
  const details: Details | undefined = Object.keys(error.details).length
    ? error.details
    : undefined;
  return new DomainError(error.code, known.message, known.status, details);
}

export const contractNotFound = () =>
  new DomainError('CONTRACT_NOT_FOUND', 'Contrat introuvable.', HttpStatus.NOT_FOUND);

export const shareNotFound = () =>
  new DomainError('CONTRACT_SHARE_NOT_FOUND', 'Lien de partage introuvable.', HttpStatus.NOT_FOUND);

export const shareLinkExpired = () =>
  new DomainError(
    'CONTRACT_SHARE_EXPIRED',
    'Ce lien n’est plus valable. Demandez-en un nouveau à la personne qui vous l’a envoyé.',
    HttpStatus.GONE,
  );

export const contractNotAvailable = () =>
  new DomainError(
    'CONTRACT_NOT_AVAILABLE',
    'Le contrat est établi une fois la réservation confirmée par le paiement.',
    HttpStatus.NOT_FOUND,
  );

export const contractGenerationFailed = (code: string) =>
  new DomainError(
    'CONTRACT_GENERATION_FAILED',
    'Le contrat n’a pas pu être établi. Notre équipe en est informée ; réessayez plus tard.',
    HttpStatus.SERVICE_UNAVAILABLE,
    { reason: code },
  );

export const actionForbidden = () =>
  new DomainError(
    'CONTRACT_ACTION_FORBIDDEN',
    "Vous n'êtes pas autorisé à effectuer cette action sur ce document.",
    HttpStatus.FORBIDDEN,
  );

export const versionObsolete = (activeDocumentId: string | null) =>
  new DomainError(
    'CONTRACT_VERSION_OBSOLETE',
    RULE_ERRORS.CONTRACT_VERSION_OBSOLETE.message,
    HttpStatus.CONFLICT,
    { activeDocumentId },
  );

export const integrityAnomaly = () =>
  new DomainError(
    'CONTRACT_INTEGRITY_ANOMALY',
    "L'intégrité de ce document n'a pas pu être vérifiée : son usage est suspendu et notre équipe est alertée.",
    HttpStatus.CONFLICT,
  );

export const templateNotFound = () =>
  new DomainError('CONTRACT_TEMPLATE_NOT_FOUND', 'Modèle introuvable.', HttpStatus.NOT_FOUND);

export const templateUnavailable = () =>
  new DomainError(
    'CONTRACT_TEMPLATE_UNAVAILABLE',
    'Aucun modèle publié ne permet d’établir ce document.',
    HttpStatus.SERVICE_UNAVAILABLE,
  );

export const otpUnavailable = () =>
  new DomainError(
    'CONTRACT_SIGNATURE_PHONE_MISSING',
    'Aucun numéro vérifié ne permet de vous envoyer le code de signature.',
    HttpStatus.CONFLICT,
  );
