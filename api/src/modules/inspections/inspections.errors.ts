import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { InspectionRuleError } from './domain/inspection-rule-error';

const { CONFLICT, UNPROCESSABLE_ENTITY, PAYLOAD_TOO_LARGE } = HttpStatus;

const RULE_ERRORS: Record<string, { status: HttpStatus; message: string }> = {
  INSPECTION_MILEAGE_INVALID: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Le kilométrage doit être un nombre entier positif.',
  },
  INSPECTION_FUEL_LEVEL_INVALID: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Choisissez un niveau de carburant : vide, ¼, ½, ¾ ou plein.',
  },
  INSPECTION_INCOMPLETE: {
    status: CONFLICT,
    message: 'Des photos ou des relevés obligatoires manquent. Complétez l’état des lieux.',
  },
  INSPECTION_VERSION_CHANGED: {
    status: CONFLICT,
    message: 'L’état des lieux a été modifié entre-temps. Vérifiez-le avant de le valider.',
  },
  INSPECTION_ALREADY_SIGNED: {
    status: CONFLICT,
    message: 'Vous avez déjà validé cet état des lieux.',
  },
  INSPECTION_LOCKED: {
    status: CONFLICT,
    message: 'Cet état des lieux est validé : il ne peut plus être modifié.',
  },
  MEDIA_TOO_LARGE: { status: PAYLOAD_TOO_LARGE, message: 'Ce fichier est trop lourd.' },
  MEDIA_UNREADABLE: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Ce fichier est illisible ou corrompu. Reprenez la photo.',
  },
  MEDIA_RESOLUTION_TOO_LOW: {
    status: UNPROCESSABLE_ENTITY,
    message: 'La photo n’est pas assez nette pour servir de preuve. Reprenez-la en plus grand.',
  },
  MEDIA_CAPTURE_TIME_INVALID: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Cette photo n’a pas été prise pendant l’état des lieux. Prenez-en une nouvelle.',
  },
  DAMAGE_EVIDENCE_REQUIRED: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Ajoutez au moins une photo du dommage.',
  },
  DAMAGE_DUPLICATE: {
    status: CONFLICT,
    message: 'Ce dommage est déjà noté sur cette zone.',
  },
  DAMAGE_AMOUNT_NOT_ALLOWED: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Seul le propriétaire chiffre un dommage, et seulement au retour.',
  },
  DAMAGE_AMOUNT_INVALID: {
    status: UNPROCESSABLE_ENTITY,
    message: 'Le montant doit être un nombre entier de francs CFA.',
  },
  CLAIM_NOT_PENDING: { status: CONFLICT, message: 'Ces frais n’attendent plus de réponse.' },
  CLAIM_RESPONSE_CLOSED: {
    status: CONFLICT,
    message: 'Le délai de réponse est dépassé : la retenue a été appliquée.',
  },
  CLAIM_RESPONSE_OPEN: { status: CONFLICT, message: 'Le délai de réponse court encore.' },
};

export function applyInspectionRule<T>(action: () => T): T {
  try {
    return action();
  } catch (error) {
    if (!(error instanceof InspectionRuleError)) throw error;
    const known = RULE_ERRORS[error.code];
    if (!known) throw error;
    throw new DomainError(error.code, known.message, known.status, error.details);
  }
}

export const inspectionNotFound = () =>
  new DomainError('INSPECTION_NOT_FOUND', 'État des lieux introuvable.', HttpStatus.NOT_FOUND);

export const mediaNotFound = () =>
  new DomainError('INSPECTION_MEDIA_NOT_FOUND', 'Média introuvable.', HttpStatus.NOT_FOUND);

export const damageNotFound = () =>
  new DomainError('DAMAGE_NOT_FOUND', 'Dommage introuvable.', HttpStatus.NOT_FOUND);

export const reportNotFound = () =>
  new DomainError(
    'INSPECTION_REPORT_NOT_FOUND',
    'La comparaison sera disponible après l’état des lieux de retour.',
    HttpStatus.NOT_FOUND,
  );

export const phaseNotOpen = () =>
  new DomainError(
    'INSPECTION_NOT_OPEN',
    "L'état des lieux n'est pas possible à ce stade de la réservation.",
    HttpStatus.CONFLICT,
  );

export const notAuthor = () =>
  new DomainError(
    'INSPECTION_ACTION_FORBIDDEN',
    'Seul son auteur peut retirer cet élément.',
    HttpStatus.FORBIDDEN,
  );

export const formatUnsupported = () =>
  new DomainError(
    'MEDIA_FORMAT_UNSUPPORTED',
    'Format non pris en charge : envoyez une photo JPEG, PNG ou WebP, ou une vidéo MP4.',
    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
  );

export const fileMissing = () =>
  new DomainError('FILE_MISSING', 'Ajoutez un fichier.', HttpStatus.BAD_REQUEST);

export const mediaLimitReached = (max: number) =>
  new DomainError(
    'MEDIA_LIMIT_REACHED',
    `Un état des lieux compte au plus ${max} photos et vidéos.`,
    HttpStatus.CONFLICT,
  );

export const mediaUnknown = () =>
  new DomainError(
    'DAMAGE_MEDIA_UNKNOWN',
    'Les photos du dommage doivent appartenir à cet état des lieux.',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

export const claimNotFound = () =>
  new DomainError(
    'CLAIM_NOT_FOUND',
    'Aucun frais à valider sur cette réservation.',
    HttpStatus.NOT_FOUND,
  );

export const accessoryUnknown = (allowed: string[]) =>
  new DomainError(
    'ACCESSORY_UNKNOWN',
    `Accessoire inconnu. Valeurs possibles : ${allowed.join(', ')}.`,
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

export const integrityAnomaly = () =>
  new DomainError(
    'INSPECTION_INTEGRITY_ANOMALY',
    "L'intégrité de cet état des lieux n'a pas pu être vérifiée : notre équipe est alertée.",
    HttpStatus.CONFLICT,
  );
