import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BookingStatus } from './domain/booking-status';

const DATETIME = { message: 'Date et heure au format ISO 8601 attendues.' };
const CODE = /^[A-Z][A-Z0-9_]{1,39}$/;
const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;
const csv = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : value;

export class BookingQuoteDto {
  @IsUUID('4', { message: 'Identifiant de véhicule invalide.' })
  vehicleId: string;

  @IsISO8601({ strict: true }, DATETIME)
  startAt: string;

  @IsISO8601({ strict: true }, DATETIME)
  endAt: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(CODE, { each: true, message: 'Code d’option invalide.' })
  options?: string[];
}

export class CreateBookingDto extends BookingQuoteDto {
  /** Message au propriétaire joint à la demande (réservation par conversation). */
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  message?: string;

  /** Acceptation explicite et horodatée des conditions affichées (MFC-05F) ; contrat signé : MFC-07. */
  @Equals(true, { message: 'Acceptez les conditions de location pour envoyer la demande.' })
  acceptRentalTerms: boolean;

  /** Total affiché au locataire : refusé s'il ne correspond plus au tarif (MFC-05A §12). */
  @IsOptional()
  @IsInt({ message: 'Le montant attendu doit être un entier en FCFA.' })
  @Min(0)
  expectedTotalAmount?: number;
}

export class DecisionDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  message?: string;
}

export const REFUSAL_REASONS = [
  'VEHICLE_UNAVAILABLE',
  'DATES_NOT_SUITABLE',
  'RENTER_PROFILE',
  'OTHER',
];

export class RefuseDto extends DecisionDto {
  @IsOptional()
  @IsIn(REFUSAL_REASONS, { message: `Motif inconnu : ${REFUSAL_REASONS.join(', ')}.` })
  reason?: string;
}

export const CANCELLATION_REASONS = [
  'CHANGE_OF_PLANS',
  'FOUND_ANOTHER_VEHICLE',
  'VEHICLE_UNAVAILABLE',
  'VEHICLE_DAMAGED',
  'RENTER_UNREACHABLE',
  'FORCE_MAJEURE',
  'OTHER',
];

export class CancelDto {
  @IsIn(CANCELLATION_REASONS, { message: `Motif inconnu : ${CANCELLATION_REASONS.join(', ')}.` })
  reason: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  message?: string;
}

export class AdminCancelDto extends CancelDto {
  /** Cas de force majeure validé : remboursement intégral, sans pénalité (MFC-05D §6). */
  @IsOptional()
  @IsBoolean()
  forceMajeure?: boolean;

  /** Dérogation : pourcentage de la location remboursé, à la place de la politique. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  refundPercent?: number;
}

export class ChangeRequestDto {
  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  startAt?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  endAt?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(CODE, { each: true, message: 'Code d’option invalide.' })
  options?: string[];

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  message?: string;
}

export class ReadingsDto {
  @IsInt({ message: 'Le kilométrage doit être un nombre entier.' })
  @Min(0)
  @Max(2_000_000)
  mileageKm: number;

  @IsInt({ message: 'Le niveau de carburant ou de batterie doit être un entier entre 0 et 100.' })
  @Min(0)
  @Max(100)
  fuelLevelPercent: number;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class CheckOutDto extends ReadingsDto {
  /** Dommage constaté à la restitution : ouvre un litige et gèle la caution. */
  @IsOptional()
  @IsBoolean()
  damageReported?: boolean;
}

export const DISPUTE_REASONS = [
  'DAMAGE',
  'LATE_RETURN',
  'NOT_AS_DESCRIBED',
  'NO_SHOW',
  'PAYMENT',
  'CLEANLINESS',
  'LOST_ITEM',
  'FRAUD',
  'OTHER',
];

/** Types de litiges de MFC-05H §4. */
export class OpenDisputeDto {
  @IsIn(DISPUTE_REASONS, { message: `Type de litige inconnu : ${DISPUTE_REASONS.join(', ')}.` })
  reason: string;

  @Transform(trimmed)
  @IsString()
  @MaxLength(2000)
  description: string;
}

export class ResolveDisputeDto {
  @IsInt({ message: 'La retenue doit être un entier en FCFA.' })
  @Min(0)
  retainedDepositAmount: number;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export enum BookingRoleFilter {
  Renter = 'RENTER',
  Owner = 'OWNER',
}

export class BookingListQueryDto {
  @IsOptional()
  @IsEnum(BookingRoleFilter, { message: 'Rôle inconnu : RENTER ou OWNER.' })
  role?: BookingRoleFilter;

  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsEnum(BookingStatus, { each: true, message: 'Statut de réservation inconnu.' })
  status?: BookingStatus[];

  /** Réservations qui chevauchent [from, to[. */
  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  to?: string;

  /** Numéro de réservation, exact ou début. */
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(12)
  reference?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}

export class AdminBookingListQueryDto extends BookingListQueryDto {
  @IsOptional()
  @IsUUID('4')
  vehicleId?: string;

  @IsOptional()
  @IsUUID('4')
  userId?: string;
}

/** Moyen de paiement (WF-13) : opérateur Mobile Money, numéro saisi ou celui du compte. */
export class PayDto {
  @Transform(trimmed)
  @IsString()
  @MaxLength(20)
  operator: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(30)
  phone?: string;
}
