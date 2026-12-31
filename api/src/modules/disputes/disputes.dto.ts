import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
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
} from 'class-validator';
import { DecisionType } from './domain/dispute-decision';
import { EvidenceKind } from './domain/dispute-evidence';
import { Priority, Severity } from './domain/dispute-qualification';
import { DisputeStatus } from './domain/dispute-status';

export const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const asBoolean = ({ value }: { value: unknown }) =>
  value === true || value === 'true' ? true : value === false || value === 'false' ? false : value;

/**
 * Les longueurs métier sont contrôlées par le domaine (messages en français, D-084) ; les bornes
 * ci-dessous ne protègent que le serveur.
 */
const TEXT_MAX = 5000;

export class CreateDisputeDto {
  @IsUUID()
  bookingId: string;

  @IsString()
  @MaxLength(20)
  category: string;

  @Transform(trimmed)
  @IsString()
  @MaxLength(TEXT_MAX)
  description: string;

  @IsOptional()
  @IsInt({ message: 'Le montant réclamé doit être un entier en FCFA.' })
  claimedAmount?: number;
}

export class MyDisputesQueryDto {
  @IsOptional()
  @IsUUID()
  bookingId?: string;
}

export class EvidenceDto {
  @IsEnum(EvidenceKind, { message: 'Type de pièce inconnu.' })
  kind: EvidenceKind;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(500)
  description?: string;

  /** Heure de prise de vue lue sur le téléphone ; l'horodatage serveur fait foi. */
  @IsOptional()
  @IsISO8601()
  capturedAt?: string;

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

  /** Nouvelle version d'une pièce en attente ou rejetée. */
  @IsOptional()
  @IsUUID()
  replacesId?: string;
}

export class DisputeMessageDto {
  @IsString()
  @MaxLength(TEXT_MAX)
  body: string;

  /** Note de l'équipe, invisible des parties. */
  @IsOptional()
  @Transform(asBoolean)
  @IsBoolean()
  internal?: boolean;
}

export class DisputeReasonDto {
  @Transform(trimmed)
  @IsString()
  @MaxLength(TEXT_MAX)
  reason: string;
}

export class QualifyDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  category?: string;

  @IsOptional()
  @IsEnum(Severity)
  severity?: Severity;

  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;
}

export class AssignDto {
  /** Par défaut : la personne qui prend le dossier. */
  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  /** Reprendre un dossier déjà affecté (MFC-11C §9 « réaffecter »). */
  @IsOptional()
  @IsBoolean()
  reassign?: boolean;
}

export class RequestInfoDto {
  @IsIn(['RENTER', 'OWNER', 'BOTH'])
  from: 'RENTER' | 'OWNER' | 'BOTH';

  @Transform(trimmed)
  @IsString()
  @MaxLength(TEXT_MAX)
  message: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(240)
  dueHours?: number;
}

export class RecommendDto {
  @IsEnum(DecisionType, { message: 'Type de décision inconnu.' })
  type: DecisionType;

  @IsInt({ message: 'Le montant doit être un entier en FCFA.' })
  ownerCompensation: number;

  @IsOptional()
  @IsInt({ message: 'Le montant doit être un entier en FCFA.' })
  renterRefund?: number;

  @Transform(trimmed)
  @IsString()
  @MaxLength(TEXT_MAX)
  reason: string;
}

export class AppealDecisionDto {
  /** CONFIRM : décision maintenue ; AMEND : nouveaux montants ; REOPEN : retour à l'instruction. */
  @IsIn(['CONFIRM', 'AMEND', 'REOPEN'])
  outcome: 'CONFIRM' | 'AMEND' | 'REOPEN';

  @IsOptional()
  @IsEnum(DecisionType)
  type?: DecisionType;

  @IsOptional()
  @IsInt()
  ownerCompensation?: number;

  @IsOptional()
  @IsInt()
  renterRefund?: number;

  @Transform(trimmed)
  @IsString()
  @MaxLength(TEXT_MAX)
  reason: string;
}

export class AdminDisputesQueryDto {
  @IsOptional()
  @IsUUID()
  bookingId?: string;

  @IsOptional()
  @IsEnum(DisputeStatus)
  status?: DisputeStatus;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  category?: string;

  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  /** Dossiers en retard sur leur SLA. */
  @IsOptional()
  @Transform(asBoolean)
  @IsBoolean()
  overdue?: boolean;

  /** Référence du dossier ou de la réservation. */
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(20)
  q?: string;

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

export class DisputePeriodQueryDto {
  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}
