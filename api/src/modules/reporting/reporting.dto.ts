import { IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { ReportFormat, ReportFrequency } from '../insights/domain/owner-report';
import { PlatformReport } from './domain/platform-reports';

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MESSAGE = { message: 'La date doit être au format AAAA-MM-JJ.' };

export class PeriodDto {
  @Matches(DATE, MESSAGE)
  from: string;

  @Matches(DATE, MESSAGE)
  to: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  category?: string;
}

export class PlatformReportDto extends PeriodDto {
  @IsOptional()
  @IsEnum(ReportFormat)
  format?: ReportFormat;
}

export class PlatformScheduleDto {
  @IsEnum(PlatformReport)
  report: PlatformReport;

  @IsEnum(ReportFormat)
  format: ReportFormat;

  @IsEnum(ReportFrequency)
  frequency: ReportFrequency;
}
