import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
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
  MinLength,
  ValidateNested,
} from 'class-validator';
import { MAX_VIEWS, WidgetKey, type WidgetSize } from './domain/dashboard-layout';
import { ReportFormat, ReportFrequency, ReportType } from './domain/owner-report';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MESSAGE = { message: 'Date attendue au format AAAA-MM-JJ.' };
const MAX_PRICE = 10_000_000;
const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

class PeriodDto {
  @IsISO8601({ strict: true }, DAY_MESSAGE)
  @Matches(DAY, DAY_MESSAGE)
  from: string;

  @IsISO8601({ strict: true }, DAY_MESSAGE)
  @Matches(DAY, DAY_MESSAGE)
  to: string;

  @IsOptional()
  @IsUUID('4', { message: 'Véhicule inconnu.' })
  vehicleId?: string;
}

export class StatisticsQueryDto extends PeriodDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  category?: string;
}

export class FleetCalendarQueryDto {
  @IsISO8601({ strict: true }, DAY_MESSAGE)
  @Matches(DAY, DAY_MESSAGE)
  from: string;

  @IsISO8601({ strict: true }, DAY_MESSAGE)
  @Matches(DAY, DAY_MESSAGE)
  to: string;
}

export class InsightSearchDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(2, { message: 'Saisissez au moins 2 caractères.' })
  @MaxLength(60)
  q: string;
}

class WidgetDto {
  @IsEnum(WidgetKey, { message: 'Bloc inconnu.' })
  key: WidgetKey;

  @IsBoolean()
  visible: boolean;

  @IsIn(['NORMAL', 'LARGE'], { message: 'Taille inconnue.' })
  size: WidgetSize;
}

class ViewDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(1, { message: 'Donnez un nom à la vue.' })
  @MaxLength(30)
  name: string;

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => WidgetDto)
  widgets: WidgetDto[];
}

export class DashboardPreferencesDto {
  /** Liste vide : retour à la disposition d'origine. */
  @IsArray()
  @ArrayMaxSize(MAX_VIEWS, { message: `Enregistrez ${MAX_VIEWS} vues au plus.` })
  @ValidateNested({ each: true })
  @Type(() => ViewDto)
  views: ViewDto[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000_000)
  monthlyRevenueGoal?: number | null;
}

export class AdviceDecisionDto {
  @IsBoolean({ message: 'Indiquez si le conseil est appliqué ou ignoré.' })
  apply: boolean;
}

export class ForecastQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsIn([30, 60, 90], { message: 'Prévision sur 30, 60 ou 90 jours.' })
  days?: number;

  @IsOptional()
  @IsUUID('4', { message: 'Véhicule inconnu.' })
  vehicleId?: string;
}

export class SimulationDto {
  @IsUUID('4', { message: 'Véhicule inconnu.' })
  vehicleId: string;

  @IsInt()
  @Min(1)
  @Max(MAX_PRICE)
  dailyPrice: number;

  /** Absent : occupation des 90 derniers jours. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  occupancyPercent?: number;
}

export class InsightReportDto extends PeriodDto {
  @IsEnum(ReportType, { message: 'Rapport inconnu.' })
  type: ReportType;

  @IsEnum(ReportFormat, { message: 'Format inconnu : CSV, XLSX, PDF ou JSON.' })
  format: ReportFormat;
}

export class ReportScheduleDto {
  @IsEnum(ReportType, { message: 'Rapport inconnu.' })
  type: ReportType;

  @IsEnum(ReportFormat, { message: 'Format inconnu : CSV, XLSX, PDF ou JSON.' })
  format: ReportFormat;

  @IsEnum(ReportFrequency, { message: 'Fréquence inconnue : WEEKLY ou MONTHLY.' })
  frequency: ReportFrequency;
}
