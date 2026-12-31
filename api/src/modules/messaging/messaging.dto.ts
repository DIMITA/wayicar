import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumberString,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { BookingStatus } from '../bookings/domain/booking-status';
import { PageQueryDto } from '../payments/payments.dto';
import { MessageReportStatus } from './entities/messaging.entity';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const CONVERSATION_FILTERS = ['ALL', 'UNREAD', 'ARCHIVED'] as const;
export type ConversationFilter = (typeof CONVERSATION_FILTERS)[number];

export class ConversationQueryDto extends PageQueryDto {
  @IsOptional()
  @IsIn(CONVERSATION_FILTERS, { message: 'Filtre inconnu.' })
  filter?: ConversationFilter;

  @IsOptional()
  @IsEnum(BookingStatus, { message: 'Statut inconnu.' })
  status?: BookingStatus;

  /** Prénom, véhicule, référence ou texte d'un message. */
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(60)
  q?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;
}

export class ThreadQueryDto {
  /** `sequence` du plus ancien message affiché : la page d'avant. */
  @IsOptional()
  @IsNumberString({ no_symbols: true })
  @MaxLength(18)
  before?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class SendMessageDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(2000, { message: 'Votre message est trop long (2 000 caractères au maximum).' })
  body?: string;

  /** Durée d'un message vocal, en millisecondes. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3_600_000)
  durationMs?: number;
}

export class ConversationSettingsDto {
  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;
}

export class MessageReasonDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Expliquez en quelques mots (5 caractères au moins).' })
  @MaxLength(500)
  reason: string;
}

export class ReportDecisionDto extends MessageReasonDto {
  @IsBoolean({ message: 'Indiquez si le message est retiré.' })
  uphold: boolean;
}

export class ReportQueryDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(MessageReportStatus, { message: 'Statut inconnu.' })
  status?: MessageReportStatus;
}

export class MessagingPreferencesDto {
  @IsArray()
  @ArrayMaxSize(10, { message: 'Gardez 10 réponses rapides au maximum.' })
  @IsString({ each: true })
  @MinLength(1, { each: true, message: 'Une réponse rapide est vide.' })
  @MaxLength(200, { each: true, message: 'Une réponse rapide fait 200 caractères au maximum.' })
  quickReplies: string[];

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(500, { message: 'La réponse automatique fait 500 caractères au maximum.' })
  autoReply?: string | null;

  @IsOptional()
  @IsBoolean()
  autoTranslate?: boolean;
}
