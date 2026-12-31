import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../common/errors/domain-error';
import { NotificationRuleError } from './domain/notification-rule-error';

const { CONFLICT, FORBIDDEN, NOT_FOUND, UNPROCESSABLE_ENTITY } = HttpStatus;

const RULE_ERRORS: Record<string, { status: HttpStatus; message: string }> = {
  PREFERENCE_MANDATORY: {
    status: UNPROCESSABLE_ENTITY,
    message:
      'Les notifications de sécurité, de contrat et de paiement sont obligatoires : elles restent actives.',
  },
  PREFERENCE_CATEGORY_UNKNOWN: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Catégorie de notification inconnue.',
  },
  PREFERENCE_CHANNEL_UNKNOWN: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Canal indisponible : choisissez entre push, e-mail et SMS.',
  },
  QUIET_HOURS_INVALID: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Indiquez une heure de début et une heure de fin différentes, au format HH:MM.',
  },
  LANGUAGE_UNSUPPORTED: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Cette langue n’est pas encore proposée pour les notifications.',
  },
  NOTIFICATION_CRITICAL_UNACKNOWLEDGED: {
    status: CONFLICT,
    message: 'Lisez cette alerte importante avant de l’archiver ou de la supprimer.',
  },
  TEMPLATE_INCOMPLETE: {
    status: UNPROCESSABLE_ENTITY,
    message:
      'Le modèle est vide ou utilise une variable que cet événement ne fournit pas. Corrigez-le.',
  },
  CAMPAIGN_TEMPLATE_INCOMPLETE: {
    status: UNPROCESSABLE_ENTITY,
    message:
      'Le titre et le texte sont obligatoires, et seule la variable {firstName} est disponible.',
  },
  CAMPAIGN_SEGMENT_EMPTY: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Aucun utilisateur ne correspond à ce segment : élargissez les critères.',
  },
  CAMPAIGN_STATUS_INVALID: {
    status: CONFLICT,
    message: 'Cette action n’est pas possible dans l’état actuel de la campagne.',
  },
  CAMPAIGN_SELF_APPROVAL: {
    status: FORBIDDEN,
    message: 'Une campagne doit être validée par un autre membre de l’équipe.',
  },
};

export function applyNotificationRule<T>(action: () => T): T {
  try {
    return action();
  } catch (error) {
    if (!(error instanceof NotificationRuleError)) throw error;
    const known = RULE_ERRORS[error.code];
    if (!known) throw error;
    throw new DomainError(error.code, known.message, known.status, error.details);
  }
}

export const notificationNotFound = () =>
  new DomainError('NOTIFICATION_NOT_FOUND', 'Notification introuvable.', NOT_FOUND);

export const deviceNotFound = () =>
  new DomainError('PUSH_DEVICE_NOT_FOUND', 'Appareil introuvable.', NOT_FOUND);

export const campaignNotFound = () =>
  new DomainError('CAMPAIGN_NOT_FOUND', 'Campagne introuvable.', NOT_FOUND);

export const templateNotFound = () =>
  new DomainError('TEMPLATE_NOT_FOUND', 'Modèle de notification introuvable.', NOT_FOUND);

export const templateVersionNotFound = () =>
  new DomainError('TEMPLATE_VERSION_NOT_FOUND', 'Version de modèle introuvable.', NOT_FOUND);

export const nothingToResend = () =>
  new DomainError(
    'NOTHING_TO_RESEND',
    'Aucun envoi en échec ou expiré à relancer sur ces canaux.',
    CONFLICT,
  );

export const campaignDuplicate = (campaignId: string) =>
  new DomainError(
    'CAMPAIGN_DUPLICATE',
    'Une campagne identique a déjà été lancée récemment pour ce segment. Confirmez pour l’envoyer quand même.',
    CONFLICT,
    { campaignId },
  );

export const campaignTypeNotAllowed = () =>
  new DomainError(
    'CAMPAIGN_TYPE_FORBIDDEN',
    'Seule l’administration peut créer une campagne de sécurité ou marketing.',
    FORBIDDEN,
  );

export const campaignTooLong = (max: number) =>
  new DomainError(
    'CAMPAIGN_BODY_TOO_LONG',
    `Le texte d’une campagne compte au plus ${max} caractères.`,
    UNPROCESSABLE_ENTITY,
  );

export const webhookUnauthorized = () =>
  new DomainError(
    'WEBHOOK_UNAUTHORIZED',
    'Signature du fournisseur invalide.',
    HttpStatus.UNAUTHORIZED,
  );

export const webhookDisabled = () => new DomainError('NOT_FOUND', 'Route introuvable.', NOT_FOUND);
