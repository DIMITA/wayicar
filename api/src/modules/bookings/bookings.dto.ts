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
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { BookingStatus } from './domain/booking-status';
import { DeliveryPlace } from './entities/booking.entity';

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

/** Lieu de livraison demandé (WF-35). */
export class DeliveryRequestDto {
  @IsEnum(DeliveryPlace, { message: 'Type de lieu inconnu : HOME, AIRPORT ou OTHER.' })
  kind: DeliveryPlace;

  @Transform(trimmed)
  @IsString({ message: 'Indiquez l’adresse de livraison.' })
  @MaxLength(255)
  address: string;

  @IsNumber({}, { message: 'Indiquez la latitude du lieu de livraison.' })
  @Min(-90)
  @Max(90)
  latitude: number;

  @IsNumber({}, { message: 'Indiquez la longitude du lieu de livraison.' })
  @Min(-180)
  @Max(180)
  longitude: number;
}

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

  @IsOptional()
  @ValidateNested()
  @Type(() => DeliveryRequestDto)
  delivery?: DeliveryRequestDto;

  /** Code promo du propriétaire (MFC-12E). */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MaxLength(20)
  promoCode?: string;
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

  /** Obligatoire si le véhicule a un traceur actif (WF-38). */
  @IsOptional()
  @IsBoolean()
  trackerConsent?: boolean;

  /** Réservation au nom d'une entreprise dont je suis membre (WF-40). */
  @IsOptional()
  @IsUUID('4', { message: 'Entreprise inconnue.' })
  companyId?: string;

  /** Total affiché au locataire : refusé s'il ne correspond plus au tarif (MFC-05A §12). */
  @IsOptional()
  @IsInt({ message: 'Le montant attendu doit être un entier en FCFA.' })
  @Min(0)
  expectedTotalAmount?: number;
}

export class BookingDecisionDto {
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

export class RefuseDto extends BookingDecisionDto {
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

/**
 * Ouverture d'un litige (MFC-05H, MFC-11A). La catégorie est contrôlée par le dossier selon la
 * configuration (`disputes.categories`, MFC-11A §6 « catégories configurables »).
 */
export class OpenDisputeDto {
  @IsString()
  @MaxLength(20)
  reason: string;

  @Transform(trimmed)
  @IsString()
  @MaxLength(5000)
  description: string;

  @IsOptional()
  @IsInt({ message: 'Le montant réclamé doit être un entier en FCFA.' })
  claimedAmount?: number;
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
  @IsUUID('4', { message: 'Véhicule inconnu.' })
  vehicleId?: string;

  /** Numéro, véhicule ou prénom de l'autre personne (MFC-12D). */
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(60)
  q?: string;

  /** Retours en retard seulement. */
  @IsOptional()
  @IsIn(['true'], { message: 'Valeur attendue : true.' })
  late?: string;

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
