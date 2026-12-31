import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { formatXof } from '../../common/money/xof';
import { BookingRuleError } from './domain/booking-rule-error';

type Details = Record<string, unknown>;

const leadTime = (minutes: number) =>
  minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`;

const RULE_ERRORS: Record<string, { status: HttpStatus; message: (d: Details) => string }> = {
  BOOKING_TRANSITION_FORBIDDEN: {
    status: HttpStatus.CONFLICT,
    message: () => "Cette action n'est pas possible au statut actuel de la réservation.",
  },
  BOOKING_PRICING_CONFIG_INVALID: {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message: () =>
      'La configuration tarifaire de la plateforme est invalide. Contactez le support Wayicar.',
  },
  BOOKING_PERIOD_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'La date de fin doit être postérieure à la date de début.',
  },
  BOOKING_START_TOO_SOON: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Le départ doit être prévu au moins ${leadTime(Number(d.minLeadMinutes))} à l'avance.`,
  },
  BOOKING_START_TOO_FAR: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Les réservations sont ouvertes ${Number(d.horizonDays)} jours à l'avance au plus. Choisissez une date plus proche.`,
  },
  CHECK_IN_NOT_OPEN: {
    status: HttpStatus.CONFLICT,
    message: () => "Le check-in n'est pas encore ouvert : revenez le jour du départ.",
  },
  DISPUTE_WINDOW_CLOSED: {
    status: HttpStatus.CONFLICT,
    message: (d) =>
      `Le délai pour signaler un problème après la restitution est dépassé (${Number(d.hours)} h). Contactez le support Wayicar.`,
  },
  CANCELLATION_POLICY_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Le pourcentage de remboursement doit être compris entre 0 et 100.',
  },
  CHANGE_NOT_ALLOWED: {
    status: HttpStatus.CONFLICT,
    message: () => 'Cette réservation ne peut pas être modifiée à son statut actuel.',
  },
  CHANGE_EMPTY: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Indiquez au moins une modification : dates ou options.',
  },
  CHANGE_NOT_ALLOWED_DURING_RENTAL: {
    status: HttpStatus.CONFLICT,
    message: () => 'Pendant la location, seule une prolongation de la date de retour est possible.',
  },
  CHANGE_TOO_LATE: {
    status: HttpStatus.CONFLICT,
    message: (d) =>
      `Les dates et options ne peuvent plus être modifiées moins de ${Number(d.minHours)} h avant le départ. Vous pouvez encore demander une prolongation.`,
  },
  HANDOVER_READINGS_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () =>
      'Indiquez le kilométrage (nombre entier) et le niveau de carburant ou de batterie (0 à 100 %).',
  },
  MILEAGE_INCONSISTENT: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Le kilométrage de retour ne peut pas être inférieur à celui du départ.',
  },
};

export function toDomainError(error: BookingRuleError): DomainError {
  const known = RULE_ERRORS[error.code];
  if (!known) return new DomainError(error.code, error.code, HttpStatus.UNPROCESSABLE_ENTITY);
  return new DomainError(error.code, known.message(error.details), known.status, error.details);
}

/** Exécute une règle du domaine et traduit sa violation en erreur HTTP. */
export function applyBookingRule<T>(rule: () => T): T {
  try {
    return rule();
  } catch (error) {
    if (error instanceof BookingRuleError) throw toDomainError(error);
    throw error;
  }
}

export const bookingNotFound = () =>
  new DomainError('BOOKING_NOT_FOUND', 'Réservation introuvable.', HttpStatus.NOT_FOUND);

export const changeNotFound = () =>
  new DomainError('CHANGE_NOT_FOUND', 'Demande de modification introuvable.', HttpStatus.NOT_FOUND);

export const paymentNotFound = () =>
  new DomainError('PAYMENT_NOT_FOUND', 'Paiement introuvable.', HttpStatus.NOT_FOUND);

export const actionForbidden = () =>
  new DomainError(
    'BOOKING_ACTION_FORBIDDEN',
    "Cette action revient à l'autre partie de la réservation.",
    HttpStatus.FORBIDDEN,
  );

export const noticeTooShort = (hours: number) =>
  new DomainError(
    'BOOKING_NOTICE_TOO_SHORT',
    `Ce propriétaire demande un préavis de ${hours} h. Choisissez un départ plus tard.`,
    HttpStatus.UNPROCESSABLE_ENTITY,
    { hours },
  );

export const trackerConsentRequired = () =>
  new DomainError(
    'TRACKER_CONSENT_REQUIRED',
    'Ce véhicule a un traceur GPS. Acceptez-le pour envoyer la demande.',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

export const ownVehicle = () =>
  new DomainError(
    'BOOKING_OWN_VEHICLE',
    'Vous ne pouvez pas réserver votre propre véhicule.',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

export const profileIncomplete = (missing: string[]) =>
  new DomainError(
    'PROFILE_INCOMPLETE',
    'Complétez votre profil (identité, e-mail vérifié, date de naissance, adresse) avant votre première réservation.',
    HttpStatus.UNPROCESSABLE_ENTITY,
    { missing },
  );

export const vehicleUnavailable = (reasons: string[]) =>
  new DomainError(
    'VEHICLE_UNAVAILABLE',
    "Ce véhicule n'est pas disponible sur cette période. Choisissez d'autres dates ou un autre véhicule.",
    HttpStatus.CONFLICT,
    { reasons },
  );

export const priceChanged = (totalAmount: number) =>
  new DomainError(
    'BOOKING_PRICE_CHANGED',
    `Le prix a changé depuis votre simulation : le nouveau total est de ${formatXof(totalAmount)}. Vérifiez-le avant de confirmer.`,
    HttpStatus.CONFLICT,
    { totalAmount },
  );

export const renterKycInvalid = () =>
  new DomainError(
    'RENTER_KYC_INVALID',
    "La vérification d'identité du locataire n'est plus valide : cette demande ne peut pas être acceptée.",
    HttpStatus.CONFLICT,
  );

export const paymentNotExpected = () =>
  new DomainError(
    'PAYMENT_NOT_EXPECTED',
    "Aucun paiement n'est attendu pour le moment.",
    HttpStatus.CONFLICT,
  );

export const paymentProviderUnavailable = () =>
  new DomainError(
    'PAYMENT_PROVIDER_UNAVAILABLE',
    'Le service de paiement est momentanément indisponible. Réessayez dans quelques instants.',
    HttpStatus.BAD_GATEWAY,
  );

export const changeAlreadyPending = () =>
  new DomainError(
    'CHANGE_ALREADY_PENDING',
    'Une demande de modification est déjà en cours sur cette réservation.',
    HttpStatus.CONFLICT,
  );

export const ownerChangeForbidden = () =>
  new DomainError(
    'CHANGE_FORBIDDEN_FOR_OWNER',
    'Le propriétaire peut proposer une prolongation, pas modifier les dates de départ ni les options.',
    HttpStatus.FORBIDDEN,
  );

export const contractNotSigned = () =>
  new DomainError(
    'CONTRACT_NOT_SIGNED',
    'Le contrat de location doit être signé par les deux parties avant le départ.',
    HttpStatus.CONFLICT,
  );

export const inspectionIncomplete = () =>
  new DomainError(
    'INSPECTION_INCOMPLETE',
    "Complétez l'état des lieux (photos obligatoires) avant de valider.",
    HttpStatus.CONFLICT,
  );

export const depositAlreadySettled = () =>
  new DomainError(
    'DEPOSIT_ALREADY_SETTLED',
    'La caution a déjà été restituée : contactez le support Wayicar.',
    HttpStatus.CONFLICT,
  );

export const disputeAlreadyOpen = () =>
  new DomainError(
    'DISPUTE_ALREADY_OPEN',
    'Un litige est déjà en cours sur cette réservation : ajoutez vos éléments au dossier existant.',
    HttpStatus.CONFLICT,
  );

export const retainedAmountInvalid = (depositAmount: number) =>
  new DomainError(
    'DEPOSIT_RETENTION_INVALID',
    `La retenue doit être comprise entre 0 et le montant de la caution (${formatXof(depositAmount)}).`,
    HttpStatus.UNPROCESSABLE_ENTITY,
    { depositAmount },
  );

/** Violation d'une contrainte d'exclusion PostgreSQL (chevauchement). */
export function isExclusionViolation(error: unknown, constraint: string): boolean {
  const driverError = (error as { driverError?: { code?: string; constraint?: string } })
    ?.driverError;
  return driverError?.code === '23P01' && driverError.constraint === constraint;
}
