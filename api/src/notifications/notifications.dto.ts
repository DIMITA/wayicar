import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CampaignType } from './domain/campaign';
import {
  EXTERNAL_CHANNELS,
  NotificationCategory,
  NotificationPriority,
} from './domain/notification-catalog';
import { DeliveryStatus } from './domain/delivery';
import { DevicePlatform } from './entities/push-device.entity';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const asBoolean = ({ value }: { value: unknown }) =>
  value === true || value === 'true' || value === '1';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const TIME_MESSAGE = 'Heure au format HH:MM, par exemple 22:00.';

class PageDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize?: number;
}

export class InboxQueryDto extends PageDto {
  @IsOptional()
  @IsIn(['inbox', 'archived'])
  view?: 'inbox' | 'archived';

  @IsOptional()
  @Transform(asBoolean)
  @IsBoolean()
  unread?: boolean;

  @IsOptional()
  @IsEnum(NotificationCategory)
  category?: NotificationCategory;

  @IsOptional()
  @IsEnum(NotificationPriority)
  priority?: NotificationPriority;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class ReadAllDto {
  @IsOptional()
  @IsEnum(NotificationCategory)
  category?: NotificationCategory;
}

class QuietHoursDto {
  @Matches(TIME, { message: TIME_MESSAGE })
  start: string;

  @Matches(TIME, { message: TIME_MESSAGE })
  end: string;
}

export class NotificationUpdatePreferencesDto {
  @IsOptional()
  @IsObject()
  channels?: Record<string, boolean>;

  @IsOptional()
  @IsObject()
  categories?: Record<string, boolean>;

  @IsOptional()
  @IsString()
  @MaxLength(5)
  language?: string;

  /** null retire les heures de silence. */
  @IsOptional()
  @ValidateNested()
  @Type(() => QuietHoursDto)
  quietHours?: QuietHoursDto | null;

  /** Version lue par l'appareil (synchronisation multi-appareils). */
  @IsOptional()
  @IsInt()
  @Min(0)
  version?: number;
}

export class RegisterDeviceDto {
  @IsString()
  @MinLength(16)
  @MaxLength(4096)
  token: string;

  @IsEnum(DevicePlatform)
  platform: DevicePlatform;
}

export class AdminNotificationQueryDto extends PageDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsIn(EXTERNAL_CHANNELS)
  channel?: string;

  @IsOptional()
  @IsEnum(DeliveryStatus)
  status?: DeliveryStatus;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  template?: string;

  @IsOptional()
  @IsEnum(NotificationCategory)
  category?: NotificationCategory;

  @IsOptional()
  @IsUUID()
  campaignId?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class NotificationStatsQueryDto {
  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class ResendDto {
  /** Canaux à relancer ; absents : ceux en échec ou expirés. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(EXTERNAL_CHANNELS, { each: true })
  channels?: string[];
}

export class TemplateVersionDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  subject: string;

  @Transform(trimmed)
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body: string;
}

class SegmentDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(2)
  @IsIn(['DRIVER', 'OWNER'], { each: true })
  roles?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  cities?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  kycStatuses?: string[];
}

export class CampaignDto {
  @IsEnum(CampaignType, {
    message: 'Type : ADMINISTRATIVE, SECURITY ou MARKETING.',
  })
  type: CampaignType;

  @Transform(trimmed)
  @IsString()
  @MaxLength(120)
  title: string;

  @IsString()
  @MaxLength(5000)
  body: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Choisissez au moins un canal.' })
  @ArrayUnique()
  @IsIn(EXTERNAL_CHANNELS, { each: true })
  channels: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => SegmentDto)
  segment?: SegmentDto;

  @IsOptional()
  @IsISO8601()
  scheduledAt?: string | null;
}

export class UpdateCampaignDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  body?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(EXTERNAL_CHANNELS, { each: true })
  channels?: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => SegmentDto)
  segment?: SegmentDto;

  @IsOptional()
  @IsISO8601()
  scheduledAt?: string | null;
}

export class SubmitCampaignDto {
  /** CMP-006 : l'auteur confirme l'envoi d'un message identique récent. */
  @IsOptional()
  @IsBoolean()
  confirmDuplicate?: boolean;
}

export class CampaignReasonDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ReceiptDto {
  @IsString()
  @MaxLength(200)
  providerMessageId: string;

  @IsString()
  @MaxLength(40)
  status: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  code?: string;
}
