import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { AlertStatus } from './domain/alert-status';
import { AlertDecision } from './entities/compliance-alert.entity';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ComplianceAlertQueryDto {
  @IsOptional()
  @IsEnum(AlertStatus, { message: 'Statut inconnu.' })
  status?: AlertStatus;

  @IsOptional()
  @IsUUID()
  userId?: string;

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

export class MoveAlertDto {
  @IsEnum(AlertStatus, { message: 'Statut inconnu.' })
  status: AlertStatus;

  /** Visible par l'utilisateur quand des documents sont demandés ou le compte suspendu. */
  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Motivez la décision (5 caractères au moins).' })
  @MaxLength(300)
  note: string;

  @IsOptional()
  @IsEnum(AlertDecision, { message: 'Décision inconnue.' })
  decision?: AlertDecision;
}

export class ComplianceReportDto {
  @IsISO8601({ strict: true }, { message: 'Date attendue au format ISO 8601.' })
  from: string;

  @IsISO8601({ strict: true }, { message: 'Date attendue au format ISO 8601.' })
  to: string;
}
