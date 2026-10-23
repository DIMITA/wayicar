import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { ReviewRuleError } from './domain/review-rule-error';

const { CONFLICT, UNPROCESSABLE_ENTITY, FORBIDDEN } = HttpStatus;

const RULE_ERRORS: Record<string, { status: HttpStatus; message: string }> = {
  REVIEW_NOT_PARTY: {
    status: FORBIDDEN,
    message: 'Seuls le locataire et le propriétaire de cette location peuvent donner un avis.',
  },
  REVIEW_BOOKING_NOT_CLOSED: {
    status: CONFLICT,
    message: 'Vous pourrez donner votre avis une fois le véhicule restitué.',
  },
  REVIEW_WINDOW_CLOSED: {
    status: CONFLICT,
    message: 'Le délai pour donner votre avis sur cette location est dépassé.',
  },
  REVIEW_RATING_REQUIRED: { status: UNPROCESSABLE_ENTITY, message: 'Choisissez une note.' },
  REVIEW_RATING_INVALID: {
    status: UNPROCESSABLE_ENTITY,
    message: 'La note va de 1 à 5 étoiles.',
  },
  REVIEW_CRITERION_UNKNOWN: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Ce critère ne s’applique pas à votre avis.',
  },
  REVIEW_CRITERION_INVALID: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Chaque critère se note de 1 à 5 étoiles.',
  },
  REVIEW_COMMENT_REQUIRED: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Ajoutez un commentaire sur la location.',
  },
  REVIEW_COMMENT_TOO_SHORT: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Votre commentaire est trop court : décrivez la location en quelques mots.',
  },
  REVIEW_COMMENT_TOO_LONG: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Votre commentaire est trop long.',
  },
  REVIEW_CONTENT_FORBIDDEN: {
    status: UNPROCESSABLE_ENTITY,
    message:
      'Votre texte contient des propos injurieux, des coordonnées ou un lien. Retirez-les pour publier.',
  },
  REVIEW_UNDER_MODERATION: {
    status: CONFLICT,
    message: 'Votre avis est en cours d’examen : il ne peut pas être modifié pour l’instant.',
  },
  REVIEW_NOT_EDITABLE: { status: CONFLICT, message: 'Cet avis ne peut plus être modifié.' },
  REVIEW_EDIT_LIMIT_REACHED: {
    status: CONFLICT,
    message: 'Vous avez déjà modifié cet avis une fois.',
  },
  REVIEW_EDIT_WINDOW_CLOSED: {
    status: CONFLICT,
    message: 'Le délai de modification de cet avis est dépassé.',
  },
  REVIEW_RESPONSE_FORBIDDEN: {
    status: FORBIDDEN,
    message: 'Seule la personne concernée par l’avis peut y répondre.',
  },
  REVIEW_NOT_VISIBLE: { status: CONFLICT, message: 'Cet avis n’est pas visible.' },
  REVIEW_RESPONSE_EXISTS: { status: CONFLICT, message: 'Vous avez déjà répondu à cet avis.' },
  REVIEW_RESPONSE_REQUIRED: { status: UNPROCESSABLE_ENTITY, message: 'Écrivez votre réponse.' },
  REVIEW_RESPONSE_TOO_LONG: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Votre réponse est trop longue.',
  },
  REVIEW_RESPONSE_EDIT_CLOSED: {
    status: CONFLICT,
    message: 'Le délai de modification de votre réponse est dépassé.',
  },
  MODERATION_FORBIDDEN: {
    status: FORBIDDEN,
    message: 'Cette décision est réservée à l’administration.',
  },
  MODERATION_TRANSITION_INVALID: {
    status: CONFLICT,
    message: 'Cette décision ne s’applique pas au statut actuel du contenu.',
  },
  CASE_TRANSITION_INVALID: {
    status: CONFLICT,
    message: 'Cette action n’est pas possible au statut actuel du dossier.',
  },
  CASE_APPEAL_ADMIN_ONLY: {
    status: FORBIDDEN,
    message: 'Un recours est examiné par l’administration.',
  },
  CASE_APPEAL_SAME_MODERATOR: {
    status: CONFLICT,
    message: 'Un recours doit être examiné par une autre personne que l’auteur de la décision.',
  },
  CASE_NOT_CONTESTABLE: {
    status: CONFLICT,
    message: 'Aucune décision à contester sur ce dossier.',
  },
  CASE_APPEAL_LIMIT: { status: CONFLICT, message: 'Vous avez déjà contesté cette décision.' },
  CASE_APPEAL_CLOSED: {
    status: CONFLICT,
    message: 'Le délai pour contester cette décision est dépassé.',
  },
};

export function applyReviewRule<T>(action: () => T): T {
  try {
    return action();
  } catch (error) {
    if (!(error instanceof ReviewRuleError)) throw error;
    const known = RULE_ERRORS[error.code];
    if (!known) throw error;
    throw new DomainError(error.code, known.message, known.status, error.details);
  }
}

export const alreadySubmitted = () =>
  new DomainError(
    'REVIEW_ALREADY_SUBMITTED',
    'Vous avez déjà donné votre avis sur cette location.',
    CONFLICT,
  );

export const underModeration = () =>
  new DomainError(
    'REVIEW_UNDER_MODERATION',
    'Ce contenu est en cours d’examen : il ne peut pas être modifié pour l’instant.',
    CONFLICT,
  );

export const responseForbidden = () =>
  new DomainError(
    'REVIEW_RESPONSE_FORBIDDEN',
    'Seule la personne concernée par l’avis peut y répondre.',
    FORBIDDEN,
  );

export const reviewNotFound = () =>
  new DomainError('REVIEW_NOT_FOUND', 'Avis introuvable.', HttpStatus.NOT_FOUND);

export const caseNotFound = () =>
  new DomainError('REVIEW_CASE_NOT_FOUND', 'Dossier introuvable.', HttpStatus.NOT_FOUND);

export const sanctionNotFound = () =>
  new DomainError('REVIEW_SANCTION_NOT_FOUND', 'Sanction introuvable.', HttpStatus.NOT_FOUND);

export const bookingNotFound = () =>
  new DomainError('BOOKING_NOT_FOUND', 'Réservation introuvable.', HttpStatus.NOT_FOUND);

export const reviewBanned = (until: Date | null) =>
  new DomainError(
    'REVIEW_BANNED',
    'Vous ne pouvez plus publier d’avis ni de réponse pour le moment, suite à une décision de modération.',
    FORBIDDEN,
    { until: until?.toISOString() ?? null },
  );

export const reportDuplicate = () =>
  new DomainError('REPORT_DUPLICATE', 'Vous avez déjà signalé ce contenu.', CONFLICT);

export const reportOwnContent = () =>
  new DomainError(
    'REPORT_OWN_CONTENT',
    'Vous ne pouvez pas signaler votre propre contenu.',
    FORBIDDEN,
  );

export const noResponse = () =>
  new DomainError(
    'REVIEW_RESPONSE_NOT_FOUND',
    'Cet avis n’a pas de réponse.',
    HttpStatus.NOT_FOUND,
  );

export const notCaseParty = () =>
  new DomainError(
    'REVIEW_CASE_FORBIDDEN',
    'Seuls l’auteur du contenu et les personnes qui l’ont signalé suivent ce dossier.',
    FORBIDDEN,
  );

export const infoNotRequested = () =>
  new DomainError(
    'CASE_INFO_NOT_REQUESTED',
    'Aucune information complémentaire n’est demandée sur ce dossier.',
    CONFLICT,
  );

export const sanctionAlreadyLifted = () =>
  new DomainError('REVIEW_SANCTION_LIFTED', 'Cette sanction est déjà levée.', CONFLICT);
