import { Type } from 'class-transformer';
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
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { UserRole, UserStatus } from '../users/entities/user.entity';
import { KycStatus } from '../kyc/domain/kyc-status';
import { ApprovalStatus } from './entities/approval.entity';
import { AlertSeverity, PlatformAlertStatus } from './entities/platform-alert.entity';
import { HeldObject } from './entities/evidence-hold.entity';
import { STAFF_ROLES, StaffRole } from './staff.service';

export class PageDto {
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

export class ReasonDto {
  @IsString()
  @Length(5, 500, { message: 'Indiquez un motif de 5 à 500 caractères.' })
  reason: string;
}

export class GrantStaffRoleDto extends ReasonDto {
  @IsUUID()
  userId: string;

  @IsIn(STAFF_ROLES)
  role: StaffRole;
}

export class ApprovalQueryDto {
  @IsOptional()
  @IsEnum(ApprovalStatus)
  status?: ApprovalStatus;
}

export class UserQueryDto extends PageDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsEnum(KycStatus)
  kycStatus?: KycStatus;
}

export class AdminSearchDto {
  @IsString()
  @Length(2, 100, { message: 'Saisissez au moins 2 caractères.' })
  q: string;
}

export class AuditQueryDto extends PageDto {
  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  module?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  objectId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;

  @IsOptional()
  @IsUUID()
  correlationId?: string;

  /** Refus d'accès seulement (401, 403). */
  @IsOptional()
  @IsIn(['true', 'false'])
  refused?: 'true' | 'false';

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class AuditExportDto extends AuditQueryDto {
  @IsString()
  @Length(5, 500, { message: 'Indiquez pourquoi vous exportez le journal.' })
  reason: string;
}

export class PlaceHoldDto extends ReasonDto {
  @IsEnum(HeldObject)
  objectType: HeldObject;

  @IsUUID()
  objectId: string;
}

export class HoldQueryDto {
  @IsOptional()
  @IsIn(['true', 'false'])
  active?: 'true' | 'false';
}

export class AdministrationAlertQueryDto extends PageDto {
  @IsOptional()
  @IsEnum(PlatformAlertStatus)
  status?: PlatformAlertStatus;

  @IsOptional()
  @IsEnum(AlertSeverity)
  severity?: AlertSeverity;
}

export class CreateIncidentDto {
  @IsString()
  @Length(5, 200)
  title: string;

  @IsEnum(AlertSeverity)
  severity: AlertSeverity;
}

export class CloseAlertDto {
  @IsString()
  @Length(5, 1000, { message: 'Indiquez la conclusion de l’analyse.' })
  conclusion: string;
}

export class AlertRuleDto {
  @IsNumber()
  @Min(0)
  threshold: number;

  @IsEnum(AlertSeverity)
  severity: AlertSeverity;

  @IsBoolean()
  enabled: boolean;
}
