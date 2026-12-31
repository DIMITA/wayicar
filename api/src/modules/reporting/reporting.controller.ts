import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import { AnalyticsService } from './analytics.service';
import { PlatformReport } from './domain/platform-reports';
import { PlatformReportsService } from './platform-reports.service';
import { PeriodDto, PlatformReportDto, PlatformScheduleDto } from './reporting.dto';

/** Reporting et analyses (MFC-14). Chaque export est inscrit au journal d'audit. */
@Controller('admin')
@Roles(UserRole.Admin, UserRole.Support)
export class ReportingController {
  constructor(
    private readonly reports: PlatformReportsService,
    private readonly analytics: AnalyticsService,
  ) {}

  @Get('analytics')
  @Roles(UserRole.Admin)
  overview(@Query() query: PeriodDto) {
    this.reports.assertPeriod(query);
    return this.analytics.overview(query);
  }

  @Get('reports')
  catalog(@CurrentUser() user: AuthUser) {
    return this.reports.catalog(user);
  }

  @Get('reports/schedules')
  schedules(@CurrentUser() user: AuthUser) {
    return this.reports.listSchedules(user.id);
  }

  @Post('reports/schedules')
  schedule(@CurrentUser() user: AuthUser, @Body() dto: PlatformScheduleDto) {
    return this.reports.schedule(user, dto);
  }

  @Delete('reports/schedules/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  unschedule(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.unschedule(user.id, id);
  }

  @Get('reports/:code/export')
  async file(
    @CurrentUser() user: AuthUser,
    @Param('code', new ParseEnumPipe(PlatformReport)) code: PlatformReport,
    @Query() query: PlatformReportDto,
  ) {
    const { content, mime, filename } = await this.reports.file(user, code, query);
    return new StreamableFile(content, {
      type: mime,
      disposition: `attachment; filename="${filename}"`,
    });
  }
}
