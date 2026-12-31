import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/auth-user';
import { Delegable, FleetPermission } from '../../common/auth/delegation';
import { UserRole } from '../users/entities/user.entity';
import {
  AdviceDecisionDto,
  DashboardPreferencesDto,
  FleetCalendarQueryDto,
  ForecastQueryDto,
  InsightReportDto,
  ReportScheduleDto,
  InsightSearchDto,
  SimulationDto,
  StatisticsQueryDto,
} from './insights.dto';
import { OwnerAdviceService } from './owner-advice.service';
import { OwnerDashboardService } from './owner-dashboard.service';
import { OwnerReportsService } from './owner-reports.service';
import { OwnerReviewsService } from './owner-reviews.service';
import { OwnerStatisticsService } from './owner-statistics.service';

const DEFAULT_FORECAST_DAYS = 30;
const Id = () => Param('id', ParseUUIDPipe);

/** Tableau de bord, statistiques, conseils et rapports du propriétaire (MFC-12A, G, N, O). */
@Controller('me/owner')
@Roles(UserRole.Owner)
@Delegable(FleetPermission.Reports)
export class OwnerInsightsController {
  constructor(
    private readonly dashboards: OwnerDashboardService,
    private readonly stats: OwnerStatisticsService,
    private readonly advices: OwnerAdviceService,
    private readonly reports: OwnerReportsService,
    private readonly reviewStats: OwnerReviewsService,
  ) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.dashboards.dashboard(user.id);
  }

  @Get('dashboard/preferences')
  preferences(@CurrentUser() user: AuthUser) {
    return this.dashboards.preferencesOf(user.id);
  }

  @Put('dashboard/preferences')
  savePreferences(@CurrentUser() user: AuthUser, @Body() dto: DashboardPreferencesDto) {
    return this.dashboards.savePreferences(user.id, dto);
  }

  /** Vue du parc entier, un véhicule par ligne (MFC-12C). */
  @Get('calendar')
  @Delegable(FleetPermission.Calendar)
  calendar(@CurrentUser() user: AuthUser, @Query() { from, to }: FleetCalendarQueryDto) {
    return this.dashboards.calendar(user.id, { from, to });
  }

  @Get('reviews/summary')
  reviews(@CurrentUser() user: AuthUser) {
    return this.reviewStats.summary(user.id);
  }

  @Get('search')
  search(@CurrentUser() user: AuthUser, @Query() { q }: InsightSearchDto) {
    return this.dashboards.search(user.id, q);
  }

  @Get('statistics')
  statistics(@CurrentUser() user: AuthUser, @Query() query: StatisticsQueryDto) {
    const { from, to, vehicleId, category } = query;
    return this.stats.statistics(user.id, { from, to }, { vehicleId, category });
  }

  @Get('advice')
  advice(@CurrentUser() user: AuthUser) {
    return this.advices.advice(user.id);
  }

  @Get('advice/history')
  adviceHistory(@CurrentUser() user: AuthUser) {
    return this.advices.history(user.id);
  }

  @Post('advice/:key/decision')
  @HttpCode(HttpStatus.OK)
  @Delegable(null)
  decide(
    @CurrentUser() user: AuthUser,
    @Param('key') key: string,
    @Body() { apply }: AdviceDecisionDto,
  ) {
    return this.advices.decide(user.id, key, apply);
  }

  @Get('forecast')
  forecast(@CurrentUser() user: AuthUser, @Query() query: ForecastQueryDto) {
    return this.advices.forecast(user.id, query.days ?? DEFAULT_FORECAST_DAYS, query.vehicleId);
  }

  @Post('simulations')
  @HttpCode(HttpStatus.OK)
  simulate(@CurrentUser() user: AuthUser, @Body() dto: SimulationDto) {
    return this.advices.simulate(user.id, dto);
  }

  @Get('reports')
  listReports(@CurrentUser() user: AuthUser) {
    return this.reports.list(user.id);
  }

  @Post('reports')
  createReport(@CurrentUser() user: AuthUser, @Body() dto: InsightReportDto) {
    return this.reports.create(user.id, dto);
  }

  @Get('reports/:id/file')
  async reportFile(@CurrentUser() user: AuthUser, @Id() id: string) {
    const { content, mime, filename } = await this.reports.file(user.id, id);
    return new StreamableFile(content, {
      type: mime,
      disposition: `attachment; filename="${filename}"`,
    });
  }

  @Get('report-schedules')
  schedules(@CurrentUser() user: AuthUser) {
    return this.reports.listSchedules(user.id);
  }

  @Post('report-schedules')
  schedule(@CurrentUser() user: AuthUser, @Body() dto: ReportScheduleDto) {
    return this.reports.schedule(user.id, dto);
  }

  @Delete('report-schedules/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  unschedule(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.reports.unschedule(user.id, id);
  }
}
