import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { DamageSeverity, DamageType } from './domain/damage';
import { FuelLevel, InspectionZone } from './domain/inspection-checklist';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const PHASES = ['CHECK_IN', 'CHECK_OUT'] as const;

/** Position du téléphone, quand elle est disponible (MFC-08 §6 « lorsque possible »). */
class PositionDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;
}

export class ReadingsDto {
  @IsOptional()
  @IsInt({ message: 'Le kilométrage doit être un nombre entier.' })
  @Min(0)
  @Max(2_000_000)
  mileageKm?: number;

  @IsOptional()
  @IsEnum(FuelLevel, {
    message: 'Niveau de carburant : EMPTY, QUARTER, HALF, THREE_QUARTERS ou FULL.',
  })
  fuelLevel?: FuelLevel;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  accessories?: string[];

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

/** Champs du formulaire multipart qui accompagnent le fichier (`file`). */
export class MediaDto extends PositionDto {
  @IsEnum(InspectionZone, { message: 'Zone du véhicule inconnue.' })
  zone: InspectionZone;

  /** Heure de prise de vue lue sur le téléphone ; l'horodatage serveur fait foi. */
  @IsOptional()
  @IsISO8601()
  capturedAt?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000)
  accuracyM?: number;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(120)
  device?: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(300)
  comment?: string;
}

export class DamageDto {
  @IsEnum(DamageType, { message: 'Type de dommage inconnu.' })
  type: DamageType;

  @IsEnum(DamageSeverity, { message: 'Gravité : MINOR, MAJOR ou CRITICAL.' })
  severity: DamageSeverity;

  @IsEnum(InspectionZone, { message: 'Zone du véhicule inconnue.' })
  zone: InspectionZone;

  @Transform(trimmed)
  @IsString()
  @MinLength(3, { message: 'Décrivez le dommage en quelques mots.' })
  @MaxLength(500)
  description: string;

  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('4', { each: true })
  mediaIds: string[];

  /** Coût estimé, au retour et par le propriétaire seulement. */
  @IsOptional()
  @IsInt()
  estimatedAmount?: number;
}

export class SignDto extends PositionDto {
  /** Version affichée au signataire. */
  @IsInt()
  @Min(1)
  version: number;
}

export class InspectionReasonDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(3, { message: 'Indiquez la raison en quelques mots.' })
  @MaxLength(1000)
  reason: string;
}

export class CorrectionDto extends InspectionReasonDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2_000_000)
  mileageKm?: number;

  @IsOptional()
  @IsEnum(FuelLevel)
  fuelLevel?: FuelLevel;
}

export class AdminInspectionQueryDto {
  @IsOptional()
  @IsIn(PHASES)
  phase?: (typeof PHASES)[number];

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsUUID()
  bookingId?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
