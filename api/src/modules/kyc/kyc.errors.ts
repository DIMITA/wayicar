import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { KycRuleError } from './domain/kyc-dossier';

const RULE_ERRORS: Record<KycRuleError['code'], { status: HttpStatus; message: string }> = {
  KYC_TRANSITION_FORBIDDEN: {
    status: HttpStatus.CONFLICT,
    message: "Cette action n'est pas possible au statut actuel du dossier.",
  },
  KYC_TEMPORARILY_LOCKED: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    message:
      'Trop de tentatives de vérification ont échoué. Votre parcours est suspendu temporairement : réessayez plus tard.',
  },
  KYC_APPEAL_LIMIT_REACHED: {
    status: HttpStatus.CONFLICT,
    message: 'Vous avez déjà utilisé le recours prévu pour ce dossier.',
  },
  KYC_APPEAL_WINDOW_CLOSED: {
    status: HttpStatus.CONFLICT,
    message: 'Le délai pour contester ce refus est dépassé.',
  },
};

export function toDomainError(error: KycRuleError): DomainError {
  const { status, message } = RULE_ERRORS[error.code];
  return new DomainError(error.code, message, status, error.details);
}

/** Exécute une règle du domaine et traduit sa violation en erreur HTTP. */
export function applyRule<T>(rule: () => T): T {
  try {
    return rule();
  } catch (error) {
    if (error instanceof KycRuleError) throw toDomainError(error);
    throw error;
  }
}

export const kycDocumentsLocked = () =>
  new DomainError(
    'KYC_DOCUMENTS_LOCKED',
    'Votre dossier est en cours d’examen, validé ou clos : vous ne pouvez pas modifier vos documents.',
    HttpStatus.CONFLICT,
  );
