import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { DisputeRuleError } from './domain/dispute-rule-error';

const { CONFLICT, UNPROCESSABLE_ENTITY, FORBIDDEN, NOT_FOUND } = HttpStatus;

const RULE_ERRORS: Record<string, { status: HttpStatus; message: string }> = {
  INSURER_CLAIM_TRANSITION_INVALID: {
    status: CONFLICT,
    message: 'Cette réponse n’est pas possible au statut actuel du sinistre.',
  },
  INSURER_CLAIM_AMOUNT_REQUIRED: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Indiquez l’indemnité versée, au règlement du sinistre seulement.',
  },
  DISPUTE_TRANSITION_INVALID: {
    status: CONFLICT,
    message: 'Cette action n’est pas possible au statut actuel du dossier.',
  },
  DISPUTE_CATEGORY_UNKNOWN: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Choisissez un type de litige proposé.',
  },
  DISPUTE_DESCRIPTION_REQUIRED: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Décrivez le problème en quelques phrases.',
  },
  DISPUTE_DESCRIPTION_TOO_LONG: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Votre description est trop longue : résumez-la, puis ajoutez les détails en message.',
  },
  DISPUTE_AMOUNT_INVALID: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Le montant doit être un nombre entier de FCFA.',
  },
  DISPUTE_AMOUNT_TOO_HIGH: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Ce montant dépasse le plafond d’un litige.',
  },
  DISPUTE_REFUND_TOO_HIGH: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Le remboursement dépasse le montant de la location encore remboursable.',
  },
  DISPUTE_DECISION_INCONSISTENT: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Les montants ne correspondent pas au type de décision choisi.',
  },
  DISPUTE_REASON_REQUIRED: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Motivez la décision en quelques phrases.',
  },
  DISPUTE_FOUR_EYES: {
    status: CONFLICT,
    message:
      'Au-delà de ce montant, la décision est validée par une autre personne que son auteur.',
  },
  DISPUTE_APPEAL_SAME_REVIEWER: {
    status: CONFLICT,
    message: 'Un recours est examiné par une autre personne que l’auteur de la décision.',
  },
  DISPUTE_NOT_APPEALABLE: {
    status: CONFLICT,
    message: 'Aucune décision à contester sur ce dossier.',
  },
  DISPUTE_DECISION_ACCEPTED: {
    status: CONFLICT,
    message: 'Vous avez déjà accepté cette décision.',
  },
  DISPUTE_APPEAL_CLOSED: {
    status: CONFLICT,
    message: 'Le délai pour contester cette décision est dépassé.',
  },
  DISPUTE_APPEAL_LIMIT: { status: CONFLICT, message: 'Cette décision a déjà été contestée.' },
  DISPUTE_CLOSED_FOR_EVIDENCE: {
    status: CONFLICT,
    message: 'Ce dossier n’accepte plus de pièces : la décision est en cours ou rendue.',
  },
  DISPUTE_EVIDENCE_KIND_INVALID: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Le contrat, les états des lieux et les paiements sont déjà joints au dossier.',
  },
  DISPUTE_EVIDENCE_FORMAT_MISMATCH: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Ce fichier ne correspond pas au type de pièce choisi.',
  },
  DISPUTE_EVIDENCE_TOO_LARGE: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Ce fichier est trop lourd.',
  },
  DISPUTE_EVIDENCE_LIMIT: {
    status: CONFLICT,
    message: 'Le dossier a atteint le nombre maximal de pièces.',
  },
  DISPUTE_EVIDENCE_DUPLICATE: {
    status: CONFLICT,
    message: 'Cette pièce est déjà dans le dossier.',
  },
  DISPUTE_EVIDENCE_NOT_PENDING: {
    status: CONFLICT,
    message: 'Cette pièce a déjà été examinée.',
  },
  DISPUTE_EVIDENCE_IMMUTABLE: {
    status: CONFLICT,
    message: 'Une pièce validée ne peut plus être retirée.',
  },
  DISPUTE_EVIDENCE_DELETED: { status: CONFLICT, message: 'Cette pièce a été retirée.' },
  DISPUTE_EVIDENCE_NOT_OWNER: {
    status: FORBIDDEN,
    message: 'Seule la personne qui a ajouté cette pièce peut la retirer.',
  },
  DISPUTE_CLOSED_FOR_MESSAGES: {
    status: CONFLICT,
    message: 'Ce dossier est clos : les échanges sont fermés.',
  },
  DISPUTE_MESSAGE_REQUIRED: { status: UNPROCESSABLE_ENTITY, message: 'Écrivez votre message.' },
  DISPUTE_MESSAGE_TOO_LONG: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Votre message est trop long : découpez-le en plusieurs messages.',
  },
  DISPUTE_MESSAGE_LIMIT: {
    status: CONFLICT,
    message: 'Ce dossier a atteint le nombre maximal de messages.',
  },
  DISPUTE_MESSAGE_RATE: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    message: 'Vous avez envoyé beaucoup de messages : réessayez dans un moment.',
  },
};

export function applyDisputeRule<T>(action: () => T): T {
  try {
    return action();
  } catch (error) {
    if (!(error instanceof DisputeRuleError)) throw error;
    const known = RULE_ERRORS[error.code];
    if (!known) throw error;
    throw new DomainError(error.code, known.message, known.status, error.details);
  }
}

export const disputeNotFound = () =>
  new DomainError('DISPUTE_NOT_FOUND', 'Litige introuvable.', NOT_FOUND);

export const evidenceNotFound = () =>
  new DomainError('DISPUTE_EVIDENCE_NOT_FOUND', 'Pièce introuvable.', NOT_FOUND);

export const notDisputeParty = () =>
  new DomainError(
    'DISPUTE_FORBIDDEN',
    'Seuls le locataire, le propriétaire et l’équipe Wayicar suivent ce dossier.',
    FORBIDDEN,
  );

export const statusChanged = () =>
  new DomainError(
    'DISPUTE_STATUS_CHANGED',
    'Le dossier a changé entre-temps. Rechargez-le puis réessayez.',
    CONFLICT,
  );

export { disputeAlreadyOpen } from '../bookings/bookings.errors';

export const disputeDuplicate = () =>
  new DomainError(
    'DISPUTE_DUPLICATE',
    'Un litige pour ce motif a déjà été traité sur cette réservation.',
    CONFLICT,
  );

export const alreadyAssigned = () =>
  new DomainError(
    'DISPUTE_ALREADY_ASSIGNED',
    'Ce dossier vient d’être pris en charge par une autre personne.',
    CONFLICT,
  );

export const assigneeInvalid = () =>
  new DomainError(
    'DISPUTE_ASSIGNEE_INVALID',
    'Le dossier s’affecte à un membre du support ou de l’administration qui n’est pas partie au litige.',
    UNPROCESSABLE_ENTITY,
  );

export const infoNotExpected = () =>
  new DomainError(
    'DISPUTE_INFO_NOT_EXPECTED',
    'Aucun complément ne vous est demandé sur ce dossier.',
    CONFLICT,
  );

export const fileMissing = () =>
  new DomainError(
    'DISPUTE_EVIDENCE_FILE_MISSING',
    'Le fichier n’a pas été reçu en entier. Réessayez.',
    UNPROCESSABLE_ENTITY,
  );

export const formatUnsupported = () =>
  new DomainError(
    'DISPUTE_EVIDENCE_FORMAT_UNSUPPORTED',
    'Format non pris en charge : envoyez une photo (JPEG, PNG, WebP), une vidéo MP4 ou un PDF.',
    UNPROCESSABLE_ENTITY,
  );

export const evidenceCorrupted = () =>
  new DomainError(
    'DISPUTE_EVIDENCE_CORRUPTED',
    'Ce fichier ne correspond plus à son empreinte d’origine. L’équipe Wayicar est prévenue.',
    CONFLICT,
  );

export const evidenceUnavailable = () =>
  new DomainError(
    'DISPUTE_EVIDENCE_UNAVAILABLE',
    'Le fichier de cette pièce n’est plus disponible.',
    HttpStatus.GONE,
  );

export const adminOnly = () =>
  new DomainError('DISPUTE_ADMIN_ONLY', 'Cette action est réservée à l’administration.', FORBIDDEN);

export const notDecisionParty = () =>
  new DomainError(
    'DISPUTE_PARTY_ONLY',
    'Seuls le locataire et le propriétaire acceptent ou contestent la décision.',
    FORBIDDEN,
  );

export const insurerClaimNotFound = () =>
  new DomainError('INSURER_CLAIM_NOT_FOUND', 'Sinistre introuvable.', NOT_FOUND);

export const insurerClaimOpen = () =>
  new DomainError(
    'INSURER_CLAIM_OPEN',
    'Un sinistre est déjà en cours pour ce dossier, ou vient de changer. Rechargez la page.',
    CONFLICT,
  );
