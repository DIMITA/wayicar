import { CancellationPolicy } from '../bookings/domain/cancellation';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Energy, Transmission } from './domain/vehicle-details';
import { VehicleDocumentType } from './domain/vehicle-documents';
import { OptionUnit } from './domain/vehicle-features';
import { MaintenanceType } from './domain/vehicle-maintenance';
import { PhotoAngle } from './domain/vehicle-photos';
import { PriceRuleKind } from './domain/vehicle-pricing';
import { VehicleStatus } from './domain/vehicle-status';
import { VehicleDecisionReason } from './vehicle-notifier';

const DATE = { message: 'Les dates doivent être au format AAAA-MM-JJ.' };
const DATETIME = {
  message: 'Les dates et heures doivent être au format ISO 8601 (2026-11-02T09:00:00Z).',
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const TIME_MESSAGE = { message: 'Les horaires doivent être au format HH:MM.' };
const CODE = /^[A-Z][A-Z0-9_]{1,39}$/;
const INTEGER = (label: string) => ({ message: `${label} doit être un nombre entier.` });

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

/** Champ facultatif mais non effaçable : null refusé. */
const Present = () => ValidateIf((_: unknown, value: unknown) => value !== undefined);

/** Champs facultatifs à la création, effaçables avec null (MFC-03A §4, MFC-03F §4). */
class VehicleFieldsDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(60)
  version?: string | null;

  @IsOptional()
  @Transform(upper)
  @IsString()
  vin?: string | null;

  @IsOptional()
  @IsInt(INTEGER('Le kilométrage'))
  @Min(0)
  @Max(2_000_000)
  mileageKm?: number | null;

  @IsOptional()
  @IsEnum(Energy, { message: 'Énergie inconnue : PETROL, DIESEL, HYBRID, ELECTRIC ou LPG.' })
  energy?: Energy | null;

  @IsOptional()
  @IsEnum(Transmission, { message: 'Transmission inconnue : MANUAL ou AUTOMATIC.' })
  transmission?: Transmission | null;

  @IsOptional()
  @IsInt(INTEGER('Le nombre de places'))
  @Min(1)
  @Max(50)
  seats?: number | null;

  @IsOptional()
  @IsInt(INTEGER('Le nombre de portes'))
  @Min(1)
  @Max(6)
  doors?: number | null;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @Length(1, 40)
  color?: string | null;

  @IsOptional()
  @Transform(upper)
  @IsString()
  category?: string | null;

  @IsOptional()
  @IsInt(INTEGER('La puissance'))
  @Min(1)
  @Max(2000)
  powerHp?: number | null;

  @IsOptional()
  @IsInt(INTEGER('Le volume du coffre'))
  @Min(0)
  @Max(10_000)
  trunkLitres?: number | null;

  @IsOptional()
  @IsInt(INTEGER('L’autonomie'))
  @Min(1)
  @Max(2000)
  evRangeKm?: number | null;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(30)
  evPlugType?: string | null;

  @IsOptional()
  @IsInt(INTEGER('La puissance de recharge'))
  @Min(1)
  @Max(400)
  evChargingKw?: number | null;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(2000, { message: 'La description ne doit pas dépasser 2 000 caractères.' })
  description?: string | null;

  @IsOptional()
  @Transform(upper)
  @Matches(/^[A-Z]{2}$/, { message: 'Le pays doit être un code ISO à 2 lettres (BJ, SN, CI…).' })
  countryCode?: string | null;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @Length(1, 100)
  city?: string | null;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @Length(1, 100)
  locationLabel?: string | null;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @Length(3, 255)
  address?: string | null;

  /** Latitude et longitude vont ensemble. */
  @ValidateIf((dto: VehicleFieldsDto) => dto.latitude !== undefined || dto.longitude !== undefined)
  @IsNumber({}, { message: 'Indiquez la latitude et la longitude du lieu de remise.' })
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ValidateIf((dto: VehicleFieldsDto) => dto.latitude !== undefined || dto.longitude !== undefined)
  @IsNumber({}, { message: 'Indiquez la latitude et la longitude du lieu de remise.' })
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @Matches(TIME, TIME_MESSAGE)
  handoverStartTime?: string | null;

  @IsOptional()
  @Matches(TIME, TIME_MESSAGE)
  handoverEndTime?: string | null;

  @IsOptional()
  @IsBoolean()
  instantBooking?: boolean;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(2000, { message: 'Les règles de location ne doivent pas dépasser 2 000 caractères.' })
  rentalRules?: string | null;
}

export class CreateVehicleDto extends VehicleFieldsDto {
  @Transform(trimmed)
  @IsString()
  @Length(1, 60, { message: 'Indiquez la marque du véhicule.' })
  brand: string;

  @Transform(trimmed)
  @IsString()
  @Length(1, 60, { message: 'Indiquez le modèle du véhicule.' })
  model: string;

  @IsInt(INTEGER('L’année'))
  @Min(1950, { message: 'L’année doit être postérieure à 1950.' })
  @Max(2100)
  year: number;

  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$/, {
    message: 'L’immatriculation doit contenir de 2 à 20 lettres ou chiffres.',
  })
  plateNumber: string;
}

export class UpdateVehicleDto extends VehicleFieldsDto {
  @Present()
  @Transform(trimmed)
  @IsString()
  @Length(1, 60, { message: 'Indiquez la marque du véhicule.' })
  brand?: string;

  @Present()
  @Transform(trimmed)
  @IsString()
  @Length(1, 60, { message: 'Indiquez le modèle du véhicule.' })
  model?: string;

  @Present()
  @IsInt(INTEGER('L’année'))
  @Min(1950, { message: 'L’année doit être postérieure à 1950.' })
  @Max(2100)
  year?: number;

  @Present()
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$/, {
    message: 'L’immatriculation doit contenir de 2 à 20 lettres ou chiffres.',
  })
  plateNumber?: string;
}

export class VehicleOptionDto {
  @Matches(CODE, { message: 'Code d’option invalide.' })
  code: string;

  @IsInt(INTEGER('Le tarif de l’option'))
  @Min(0, { message: 'Le tarif d’une option ne peut pas être négatif.' })
  @Max(1_000_000)
  price: number;

  @IsEnum(OptionUnit, { message: 'Unité de tarif inconnue : PER_DAY ou PER_RENTAL.' })
  unit: OptionUnit;
}

export class VehicleFeaturesDto {
  @IsArray()
  @ArrayMaxSize(60)
  @Matches(CODE, { each: true, message: 'Code d’équipement invalide.' })
  equipment: string[];

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => VehicleOptionDto)
  options: VehicleOptionDto[];
}

/** Livraison proposée (WF-35), bornes : vehicles.maxDeliveryRadiusKm / maxDeliveryFee. */
export class DeliveryOfferDto {
  @IsInt(INTEGER('Le rayon de livraison'))
  @Min(1)
  radiusKm: number;

  @IsInt(INTEGER('Le forfait de livraison'))
  @Min(0)
  baseFee: number;

  @IsInt(INTEGER('Le prix du kilomètre de livraison'))
  @Min(0)
  feePerKm: number;
}

class LeadDiscountDto {
  @IsInt(INTEGER('Le nombre de jours'))
  days: number;

  @IsInt(INTEGER('La remise'))
  percent: number;
}

class AutomaticDiscountsDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => LeadDiscountDto)
  lastMinute: LeadDiscountDto | null = null;

  @IsOptional()
  @ValidateNested()
  @Type(() => LeadDiscountDto)
  earlyBird: LeadDiscountDto | null = null;
}

export class DuplicateVehicleDto {
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$/, {
    message: 'L’immatriculation doit contenir de 2 à 20 lettres ou chiffres.',
  })
  plateNumber: string;
}

export class PromoCodeDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z0-9]{4,20}$/, { message: 'Le code compte 4 à 20 lettres ou chiffres.' })
  code: string;

  @IsInt(INTEGER('La remise'))
  discountPercent: number;

  @IsISO8601({ strict: true }, DATE)
  startDate: string;

  @IsISO8601({ strict: true }, DATE)
  endDate: string;

  /** Absent : sans limite. */
  @IsOptional()
  @IsInt(INTEGER('Le nombre d’utilisations'))
  @Min(1)
  @Max(10_000)
  maxUses?: number;

  /** Absent : tous vos véhicules. */
  @IsOptional()
  @IsUUID('4', { message: 'Véhicule inconnu.' })
  vehicleId?: string;
}

class RecurrenceDto {
  @IsInt(INTEGER('L’intervalle'))
  @Min(1)
  @Max(8)
  everyWeeks: number;

  @IsISO8601({ strict: true }, DATE)
  until: string;
}

export class ServicePlanDto {
  @Transform(trimmed)
  @IsString()
  @Length(2, 80, { message: 'Nommez l’entretien (2 à 80 caractères).' })
  label: string;

  @IsOptional()
  @IsInt(INTEGER('L’intervalle en mois'))
  @Min(1)
  @Max(120)
  everyMonths?: number;

  @IsOptional()
  @IsInt(INTEGER('L’intervalle en kilomètres'))
  @Min(500)
  @Max(300_000)
  everyKm?: number;

  @IsISO8601({ strict: true }, DATE)
  lastDoneOn: string;

  @IsOptional()
  @IsInt(INTEGER('Le kilométrage'))
  @Min(0)
  @Max(2_000_000)
  lastDoneKm?: number;
}

export class ServiceDoneDto {
  @IsISO8601({ strict: true }, DATE)
  doneOn: string;

  @IsOptional()
  @IsInt(INTEGER('Le kilométrage'))
  @Min(0)
  @Max(2_000_000)
  mileageKm?: number;
}

export class MaintenanceCostsDto {
  @IsOptional()
  @IsInt(INTEGER('Le coût'))
  @Min(0)
  @Max(100_000_000)
  cost?: number | null;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(120)
  provider?: string | null;

  @IsOptional()
  @IsInt(INTEGER('Le kilométrage'))
  @Min(0)
  @Max(2_000_000)
  mileageKm?: number | null;
}

export class VehiclePricingDto {
  @IsInt(INTEGER('Le prix journalier'))
  dailyPrice: number;

  /** Absent : inchangé ; null : retiré. */
  @IsOptional()
  @IsInt(INTEGER('Le prix de la demi-journée'))
  @Min(1)
  halfDayPrice?: number | null;

  /** Samedi et dimanche. Absent : inchangé ; null : retiré. */
  @IsOptional()
  @IsInt(INTEGER('Le prix du week-end'))
  weekendPrice?: number | null;

  /** Absentes : inchangées ; null : retirées. */
  @IsOptional()
  @ValidateNested()
  @Type(() => AutomaticDiscountsDto)
  automaticDiscounts?: AutomaticDiscountsDto | null;

  /** Préavis avant un départ, en heures. Absent : inchangé. */
  @IsOptional()
  @IsInt(INTEGER('Le préavis'))
  @Min(0)
  @Max(720)
  minNoticeHours?: number;

  /** Absente : inchangée ; null : retirée. */
  @IsOptional()
  @ValidateNested()
  @Type(() => DeliveryOfferDto)
  delivery?: DeliveryOfferDto | null;

  @IsOptional()
  @IsInt(INTEGER('La réduction hebdomadaire'))
  weeklyDiscountPercent?: number;

  @IsOptional()
  @IsInt(INTEGER('La réduction mensuelle'))
  monthlyDiscountPercent?: number;

  @IsOptional()
  @IsInt(INTEGER('La durée minimale'))
  @Min(1)
  @Max(365)
  minRentalDays?: number;

  @IsOptional()
  @IsInt(INTEGER('La durée maximale'))
  @Min(1)
  @Max(365)
  maxRentalDays?: number | null;

  @IsOptional()
  @IsInt(INTEGER('Le kilométrage inclus'))
  @Min(1)
  @Max(10_000)
  includedKmPerDay?: number | null;

  @IsOptional()
  @IsInt(INTEGER('Le prix du kilomètre supplémentaire'))
  @Min(0)
  @Max(100_000)
  extraKmPrice?: number | null;

  /** Caution (D-001), bornes : vehicles.minDepositAmount / maxDepositAmount. Obligatoire pour publier. */
  @IsOptional()
  @IsInt(INTEGER('La caution'))
  depositAmount?: number;

  /** Politique d'annulation (MFC-05D §4) ; absente : politique par défaut de la plateforme. */
  @IsOptional()
  @IsEnum(CancellationPolicy, {
    message: "Politique d'annulation inconnue : FLEXIBLE, MODERATE ou STRICT.",
  })
  cancellationPolicy?: CancellationPolicy | null;
}

export class PriceRuleDto {
  @IsEnum(PriceRuleKind, { message: 'Type de règle inconnu : SEASONAL ou PROMOTION.' })
  kind: PriceRuleKind;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(100)
  label?: string;

  @IsISO8601({ strict: true }, DATE)
  startDate: string;

  @IsISO8601({ strict: true }, DATE)
  endDate: string;

  @ValidateIf((dto: PriceRuleDto) => dto.kind === PriceRuleKind.Seasonal)
  @IsInt({ message: 'Indiquez le prix journalier de la période.' })
  dailyPrice?: number;

  @ValidateIf((dto: PriceRuleDto) => dto.kind === PriceRuleKind.Promotion)
  @IsInt({ message: 'Indiquez le pourcentage de la promotion.' })
  discountPercent?: number;
}

export class QuoteQueryDto {
  @IsISO8601({ strict: true }, DATETIME)
  startAt: string;

  @IsISO8601({ strict: true }, DATETIME)
  endAt: string;

  /** Codes séparés par des virgules. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value
          .split(',')
          .map((code) => code.trim())
          .filter(Boolean)
      : value,
  )
  @IsArray()
  @Matches(CODE, { each: true, message: 'Code d’option invalide.' })
  options?: string[];
}

/** Champs multipart accompagnant le recto (`front`) et le verso facultatif (`back`). */
export class VehicleDocumentDto {
  @IsEnum(VehicleDocumentType, { message: 'Type de document inconnu.' })
  type: VehicleDocumentType;

  @IsOptional()
  @Transform(upper)
  @IsString()
  @Length(1, 60)
  documentNumber?: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @Length(2, 150)
  holderName?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATE)
  issueDate?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATE)
  expiryDate?: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(150)
  issuingAuthority?: string;
}

export class VehiclePhotoDto {
  @IsOptional()
  @IsEnum(PhotoAngle, { message: 'Angle de prise de vue inconnu.' })
  angle?: PhotoAngle;
}

export class PhotoOrderDto {
  @IsArray()
  @IsUUID('4', { each: true, message: 'Identifiant de photo invalide.' })
  photoIds: string[];
}

export class VehiclePeriodQueryDto {
  @IsISO8601({ strict: true }, DATETIME)
  from: string;

  @IsISO8601({ strict: true }, DATETIME)
  to: string;
}

export class BlockDto {
  @IsISO8601({ strict: true }, DATETIME)
  startAt: string;

  @IsISO8601({ strict: true }, DATETIME)
  endAt: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => RecurrenceDto)
  repeat?: RecurrenceDto;
}

export class MaintenanceDto {
  @IsEnum(MaintenanceType, { message: 'Type d’intervention inconnu.' })
  type: MaintenanceType;

  @IsISO8601({ strict: true }, DATETIME)
  startAt: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  endAt?: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  description?: string;
}

export class ExtendMaintenanceDto {
  @IsISO8601({ strict: true }, DATETIME)
  endAt: string;
}

export class ResolveMaintenanceDto {
  @Transform(trimmed)
  @IsString()
  @Length(3, 1000, { message: 'Décrivez la résolution (3 à 1 000 caractères).' })
  resolution: string;
}

/** Toute décision de modération porte un motif et un message au propriétaire (MFC-03G §6). */
export class VehicleDecisionDto {
  @IsEnum(VehicleDecisionReason, { message: 'Motif de décision inconnu.' })
  reason: VehicleDecisionReason;

  @Transform(trimmed)
  @IsString()
  @Length(3, 1000, {
    message: 'Le message au propriétaire est obligatoire (3 à 1 000 caractères).',
  })
  message: string;
}

export class ApproveVehicleDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export enum DocumentRejectionReason {
  Unreadable = 'UNREADABLE',
  Expired = 'EXPIRED',
  Inconsistent = 'INCONSISTENT',
  HolderMismatch = 'HOLDER_MISMATCH',
  Forged = 'FORGED',
  WrongDocument = 'WRONG_DOCUMENT',
}

export class RejectDocumentDto {
  @IsEnum(DocumentRejectionReason, { message: 'Motif de refus inconnu.' })
  reason: DocumentRejectionReason;

  @Transform(trimmed)
  @IsString()
  @Length(3, 1000, {
    message: 'Le message au propriétaire est obligatoire (3 à 1 000 caractères).',
  })
  message: string;
}

export class VehicleMessageDto {
  @Transform(trimmed)
  @IsString()
  @Length(3, 1000, { message: 'Le message est obligatoire (3 à 1 000 caractères).' })
  message: string;
}

export class AdminVehicleQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').map((status) => status.trim()) : value,
  )
  @IsArray()
  @IsEnum(VehicleStatus, { each: true, message: 'Statut de véhicule inconnu.' })
  status?: VehicleStatus[];
}
