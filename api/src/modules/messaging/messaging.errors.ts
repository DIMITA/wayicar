import {
  conflict,
  DomainError,
  forbidden,
  notFound,
  tooManyRequests,
} from '../../common/errors/domain-error';

export const messageEmpty = () =>
  new DomainError('MESSAGE_EMPTY', 'Écrivez un message ou joignez un fichier.');
export const attachmentUnsupported = () =>
  new DomainError(
    'MESSAGE_ATTACHMENT_UNSUPPORTED',
    'Joignez une photo (JPG, PNG, WebP) ou un PDF.',
  );
export const attachmentTooLarge = (maxBytes: number) =>
  new DomainError(
    'MESSAGE_ATTACHMENT_TOO_LARGE',
    `Ce fichier est trop lourd (${Math.floor(maxBytes / 1024 / 1024)} Mo au maximum).`,
  );
export const voiceTooLong = (maxSeconds: number) =>
  new DomainError(
    'MESSAGE_VOICE_TOO_LONG',
    `Un message vocal dure ${maxSeconds} secondes au maximum.`,
  );
export const attachmentsLocked = () =>
  conflict(
    'MESSAGE_ATTACHMENT_LOCKED',
    'Vous pourrez joindre des fichiers une fois la réservation payée.',
  );
export const conversationClosed = () =>
  conflict('CONVERSATION_CLOSED', 'Cette conversation est close : vous pouvez encore la relire.');
export const conversationBlocked = () =>
  forbidden('CONVERSATION_BLOCKED', 'Vous ne pouvez plus écrire à cette personne.');
export const tooManyMessages = () =>
  tooManyRequests('MESSAGE_TOO_MANY', 'Vous envoyez trop de messages. Réessayez dans un moment.');
export const messageNotFound = () => notFound('MESSAGE_NOT_FOUND', 'Ce message est introuvable.');
export const ownMessage = () =>
  conflict('MESSAGE_OWN', 'Vous ne pouvez pas signaler votre propre message.');
export const alreadyReported = () =>
  conflict('MESSAGE_ALREADY_REPORTED', 'Vous avez déjà signalé ce message.');
export const blockForbidden = () =>
  conflict(
    'CONVERSATION_BLOCK_FORBIDDEN',
    'Vous ne pouvez pas bloquer cette personne pendant la location. Contactez l’assistance.',
  );
export const reportNotFound = () =>
  notFound('MESSAGE_REPORT_NOT_FOUND', 'Ce signalement est introuvable.');
export const reportDecided = () =>
  conflict('MESSAGE_REPORT_DECIDED', 'Ce signalement a déjà été traité.');
export const staffAccessForbidden = () =>
  forbidden(
    'CONVERSATION_STAFF_FORBIDDEN',
    'Une conversation ne se consulte que pour un signalement ou un litige.',
  );
