import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { formatXof } from '../../common/money/xof';
import type { Readiness } from './domain/vehicle-lifecycle';
import { VehicleRuleError } from './domain/vehicle-rule-error';

type Details = Record<string, unknown>;

const RULE_ERRORS: Record<string, { status: HttpStatus; message: (d: Details) => string }> = {
  VEHICLE_TRANSITION_FORBIDDEN: {
    status: HttpStatus.CONFLICT,
    message: () => "Cette action n'est pas possible au statut actuel du véhicule.",
  },
  VEHICLE_ADMIN_DECISION_PENDING: {
    status: HttpStatus.CONFLICT,
    message: () =>
      'Ce véhicule fait l’objet d’une décision administrative en cours : contactez le support Wayicar.',
  },
  PHOTO_LIMIT_REACHED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) => `Vous avez atteint le nombre maximum de photos (${Number(d.max)}).`,
  },
  PHOTOS_BELOW_MINIMUM: {
    status: HttpStatus.CONFLICT,
    message: (d) =>
      `Une annonce en ligne doit garder au moins ${Number(d.min)} photos. Ajoutez-en une autre avant de retirer celle-ci.`,
  },
  PHOTO_ORDER_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'L’ordre envoyé doit reprendre toutes les photos de l’annonce, une seule fois.',
  },
  OPTION_UNKNOWN: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Une des options choisies n’existe pas dans le catalogue.',
  },
  OPTION_DUPLICATE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Chaque option ne peut être proposée qu’une fois.',
  },
  OPTION_NOT_OFFERED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Une des options choisies n’est pas proposée pour ce véhicule.',
  },
  PERIOD_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'La date de fin doit être postérieure à la date de début.',
  },
  PERIOD_IN_PAST: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Cette période est déjà passée.',
  },
  PERIOD_TOO_FAR: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Le calendrier se gère sur ${Number(d.horizonDays)} jours maximum. Choisissez une date plus proche.`,
  },
  PRICE_OUT_OF_RANGE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Le prix journalier doit être compris entre ${formatXof(Number(d.min))} et ${formatXof(Number(d.max))}.`,
  },
  DEPOSIT_OUT_OF_RANGE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `La caution doit être comprise entre ${formatXof(Number(d.min))} et ${formatXof(Number(d.max))}.`,
  },
  HALF_DAY_PRICE_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Le prix de la demi-journée ne peut pas dépasser celui de la journée.',
  },
  LEAD_DISCOUNT_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () =>
      'Vérifiez les remises automatiques : de 1 à 365 jours, et le départ proche avant la réservation anticipée.',
  },
  IMPORT_COLUMNS_MISSING: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () =>
      'Le fichier doit contenir les colonnes Marque, Modèle, Année et Immatriculation.',
  },
  IMPORT_TOO_LONG: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) => `Importez ${Number(d.max)} véhicules au plus à la fois.`,
  },
  TRACKER_RENTAL_IN_PROGRESS: {
    status: HttpStatus.CONFLICT,
    message: () => 'La position n’est pas visible pendant une location en cours.',
  },
  TRACKER_CONSENT_MISSING: {
    status: HttpStatus.CONFLICT,
    message: () => 'Le locataire n’a pas accepté le traceur pour cette location.',
  },
  RECURRENCE_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Répétition impossible : ${Number(d.max)} semaines au plus, et une durée plus courte que l’intervalle.`,
  },
  ICAL_INVALID: {
    status: HttpStatus.BAD_REQUEST,
    message: () => 'Ce fichier n’est pas un calendrier iCal (.ics).',
  },
  DELIVERY_NOT_OFFERED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Ce véhicule n’est pas proposé en livraison.',
  },
  DELIVERY_OUT_OF_ZONE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Ce lieu est hors de la zone de livraison (${Number(d.radiusKm)} km). Choisissez un lieu plus proche.`,
  },
  DELIVERY_OFFER_OUT_OF_RANGE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `La livraison est limitée à ${Number(d.maxRadiusKm)} km et ${formatXof(Number(d.maxFee))} au total.`,
  },
  DISCOUNT_OUT_OF_RANGE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) => `La réduction doit être comprise entre 0 et ${Number(d.max)} %.`,
  },
  PRICE_RULE_DATES_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () =>
      'Les dates de la règle sont incohérentes : la fin doit suivre le début et ne pas être passée.',
  },
  PRICE_RULE_CONFLICT: {
    status: HttpStatus.CONFLICT,
    message: () =>
      'Une règle du même type couvre déjà une partie de ces dates. Modifiez les dates ou supprimez l’autre règle.',
  },
  PRICE_NOT_SET: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Le prix journalier de ce véhicule n’est pas encore défini.',
  },
  RENTAL_DURATION_OUT_OF_RANGE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      d.max === null
        ? `Ce véhicule se loue au minimum ${Number(d.min)} jour(s).`
        : `Ce véhicule se loue de ${Number(d.min)} à ${Number(d.max)} jour(s).`,
  },
  MAINTENANCE_CLOSED: {
    status: HttpStatus.CONFLICT,
    message: () => 'Cette intervention est close : elle ne peut plus être modifiée.',
  },
  MAINTENANCE_ALREADY_RESOLVED: {
    status: HttpStatus.CONFLICT,
    message: () => 'Cette intervention est déjà résolue.',
  },
  MAINTENANCE_NOT_RESOLVED: {
    status: HttpStatus.CONFLICT,
    message: () => 'Indiquez d’abord la résolution de l’intervention avant de la clôturer.',
  },
  MAINTENANCE_ADMIN_REQUIRED: {
    status: HttpStatus.FORBIDDEN,
    message: () =>
      'Cet incident doit être validé par l’équipe Wayicar avant la remise en ligne du véhicule.',
  },
  MAINTENANCE_EXTENSION_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'La nouvelle date de fin doit être postérieure à la date de fin actuelle.',
  },
};

export function toDomainError(error: VehicleRuleError): DomainError {
  const known = RULE_ERRORS[error.code];
  if (!known) return new DomainError(error.code, error.code, HttpStatus.UNPROCESSABLE_ENTITY);
  return new DomainError(error.code, known.message(error.details), known.status, error.details);
}

/** Exécute une règle du domaine et traduit sa violation en erreur HTTP. */
export function applyRule<T>(rule: () => T): T {
  try {
    return rule();
  } catch (error) {
    if (error instanceof VehicleRuleError) throw toDomainError(error);
    throw error;
  }
}

export const vehicleNotFound = () =>
  new DomainError('VEHICLE_NOT_FOUND', 'Véhicule introuvable.', HttpStatus.NOT_FOUND);

export const vehicleLocked = () =>
  new DomainError(
    'VEHICLE_LOCKED',
    'Ce véhicule ne peut pas être modifié à son statut actuel (en validation, archivé ou supprimé).',
    HttpStatus.CONFLICT,
  );

export const plateAlreadyUsed = () =>
  new DomainError(
    'PLATE_ALREADY_USED',
    'Cette immatriculation est déjà enregistrée sur Wayicar. Contactez le support si ce véhicule vous appartient.',
    HttpStatus.CONFLICT,
  );

export const vinAlreadyUsed = () =>
  new DomainError(
    'VIN_ALREADY_USED',
    'Ce numéro de châssis (VIN) est déjà enregistré sur Wayicar.',
    HttpStatus.CONFLICT,
  );

export const activeBookings = () =>
  new DomainError(
    'VEHICLE_HAS_ACTIVE_BOOKINGS',
    'Ce véhicule a une réservation en cours ou à venir : il ne peut pas être archivé ni supprimé.',
    HttpStatus.CONFLICT,
  );

/** Violation de contrainte d'unicité PostgreSQL. */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const driverError = (error as { driverError?: { code?: string; constraint?: string } })
    ?.driverError;
  return driverError?.code === '23505' && driverError.constraint === constraint;
}

export const vehicleIncomplete = (readiness: Readiness) =>
  new DomainError(
    'VEHICLE_INCOMPLETE',
    'Votre annonce est incomplète. Complétez les éléments manquants avant de la publier.',
    HttpStatus.UNPROCESSABLE_ENTITY,
    { ...readiness },
  );
