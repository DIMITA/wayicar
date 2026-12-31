import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ModerationDecision, ReportReason, USER_REPORT_REASONS } from './domain/moderation';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Les bornes métier (1 à 5, longueur du commentaire) sont contrôlées par le domaine. */
export class ReviewDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La note est un nombre entier d’étoiles.' })
  rating?: number;

  @IsOptional()
  @IsObject()
  criteria?: Record<string, number>;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  comment?: string;
}

export class ResponseDto {
  @IsString()
  @MaxLength(5000)
  text: string;
}

export class ReviewReportDto {
  @IsIn(['REVIEW', 'RESPONSE'])
  target: 'REVIEW' | 'RESPONSE';

  @IsIn(USER_REPORT_REASONS, { message: `Motif : ${USER_REPORT_REASONS.join(', ')}.` })
  reason: ReportReason;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  details?: string;
}

export class CaseMessageDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Expliquez en quelques mots.' })
  @MaxLength(1000)
  message: string;
}

export class ReviewDecisionDto {
  @IsEnum(ModerationDecision)
  decision: ModerationDecision;

  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Toute décision est motivée (MFC-10D §6).' })
  @MaxLength(1000)
  reason: string;

  /** Sanction progressive de l'auteur du contenu (MFC-10D §3), réservée à l'administration. */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  sanction?: boolean;
}

export class InfoRequestDto {
  @IsIn(['AUTHOR', 'REPORTERS', 'BOTH'])
  to: 'AUTHOR' | 'REPORTERS' | 'BOTH';

  @Transform(trimmed)
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  message: string;
}

export class ReviewPageQueryDto {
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

export class PublicReviewsQueryDto extends ReviewPageQueryDto {
  @IsOptional()
  @IsIn(['OWNER', 'RENTER'])
  as?: 'OWNER' | 'RENTER';
}

export class AdminReviewsQueryDto extends ReviewPageQueryDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsString()
  vehicleId?: string;

  @IsOptional()
  @IsString()
  bookingId?: string;
}

export class AdminCasesQueryDto extends ReviewPageQueryDto {
  @IsOptional()
  @IsString()
  status?: string;
}

export class ReviewStatsQueryDto {
  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;
}
