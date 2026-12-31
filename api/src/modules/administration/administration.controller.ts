import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import {
  AdministrationAlertQueryDto,
  AlertRuleDto,
  ApprovalQueryDto,
  AuditExportDto,
  AuditQueryDto,
  CloseAlertDto,
  CreateIncidentDto,
  GrantStaffRoleDto,
  HoldQueryDto,
  PlaceHoldDto,
  ReasonDto,
  AdminSearchDto,
  UserQueryDto,
} from './administration.dto';
import { ApprovalsService } from './approvals.service';
import { AuditQueryService } from './audit-query.service';
import { DataRetentionService } from './data-retention.service';
import { DirectoryService } from './directory.service';
import { DashboardView } from './domain/metrics';
import { ApprovalType } from './entities/approval.entity';
import { EvidenceHoldsService } from './evidence-holds.service';
import { MetricsService } from './metrics.service';
import { PlatformAlertsService } from './platform-alerts.service';
import { PrioritiesService } from './priorities.service';
import { STAFF_ROLES, StaffRole, StaffService } from './staff.service';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);

/** Équipe et double validation (MFC-13A) : administrateurs seulement. */
@Controller('admin')
@Roles(UserRole.Admin)
export class AdminStaffController {
  constructor(
    private readonly staff: StaffService,
    private readonly approvals: ApprovalsService,
    private readonly directory: DirectoryService,
  ) {}

  @Get('staff')
  list() {
    return this.staff.list();
  }

  @Post('staff')
  grant(
    @CurrentUser() actor: AuthUser,
    @Body() dto: GrantStaffRoleDto,
    @Client() client: ClientContext,
  ) {
    return this.staff.grant(actor.id, dto, client);
  }

  @Delete('staff/:id/roles/:role')
  revoke(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Param('role', new ParseEnumPipe(Object.fromEntries(STAFF_ROLES.map((role) => [role, role]))))
    role: StaffRole,
    @Body() { reason }: ReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.staff.revoke(actor.id, id, role, reason, client);
  }

  @Post('staff/:id/mfa/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  resetMfa(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() { reason }: ReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.staff.resetMfa(actor.id, id, reason, client);
  }

  @Get('approvals')
  listApprovals(@Query() { status }: ApprovalQueryDto) {
    return this.approvals.list(status);
  }

  @Post('approvals/:id/approve')
  @HttpCode(HttpStatus.OK)
  approve(@CurrentUser() actor: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.approvals.approve(actor.id, id, client);
  }

  @Post('approvals/:id/reject')
  @HttpCode(HttpStatus.OK)
  reject(@CurrentUser() actor: AuthUser, @Id() id: string) {
    return this.approvals.reject(actor.id, id);
  }

  /** Suppression demandée hors de l'application (courrier, autorité) : deux administrateurs. */
  @Post('users/:id/delete')
  @HttpCode(HttpStatus.OK)
  async deleteUser(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() { reason }: ReasonDto,
    @Client() client: ClientContext,
  ) {
    await this.directory.detail(id);
    return this.approvals.request(
      ApprovalType.DeleteAccount,
      { userId: id },
      { actorId: actor.id, reason, client },
    );
  }
}

/** Recherche, tableaux de bord et alertes (MFC-13C, MFC-13D) : toute l'équipe. */
@Controller('admin')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminDeskController {
  constructor(
    private readonly directory: DirectoryService,
    private readonly metrics: MetricsService,
    private readonly alerts: PlatformAlertsService,
    private readonly priorities: PrioritiesService,
  ) {}

  @Get('priorities')
  toDo() {
    return this.priorities.list();
  }

  @Get('users')
  users(@Query() query: UserQueryDto) {
    return this.directory.list(query);
  }

  @Get('users/:id')
  user(@Id() id: string) {
    return this.directory.detail(id);
  }

  @Get('search')
  search(@Query() { q }: AdminSearchDto) {
    return this.directory.search(q);
  }

  @Get('dashboards/support')
  supportDashboard() {
    return this.metrics.dashboard(DashboardView.Support);
  }

  @Get('dashboards/:view')
  @Roles(UserRole.Admin)
  dashboard(@Param('view', new ParseEnumPipe(DashboardView)) view: DashboardView) {
    return this.metrics.dashboard(view);
  }

  @Get('alerts')
  listAlerts(@Query() query: AdministrationAlertQueryDto) {
    return this.alerts.list(query);
  }

  @Post('alerts')
  openIncident(@CurrentUser() actor: AuthUser, @Body() dto: CreateIncidentDto) {
    return this.alerts.openIncident(actor.id, dto);
  }

  @Get('alerts/rules')
  rules() {
    return this.alerts.listRules();
  }

  @Put('alerts/rules/:metric')
  @Roles(UserRole.Admin)
  changeRule(
    @CurrentUser() actor: AuthUser,
    @Param('metric') metric: string,
    @Body() dto: AlertRuleDto,
  ) {
    return this.alerts.changeRule(actor.id, metric, dto);
  }

  @Post('alerts/:id/assign')
  @HttpCode(HttpStatus.OK)
  assign(@CurrentUser() actor: AuthUser, @Id() id: string) {
    return this.alerts.assign(actor.id, id);
  }

  @Post('alerts/:id/close')
  @HttpCode(HttpStatus.OK)
  close(@CurrentUser() actor: AuthUser, @Id() id: string, @Body() { conclusion }: CloseAlertDto) {
    return this.alerts.close(actor.id, id, conclusion);
  }
}

/** Journal d'audit et gel de preuves (MFC-13E) : administrateurs seulement. */
@Controller('admin')
@Roles(UserRole.Admin)
export class AdminAuditController {
  constructor(
    private readonly audit: AuditQueryService,
    private readonly holds: EvidenceHoldsService,
    private readonly retention: DataRetentionService,
  ) {}

  /** Purges déjà faites (D-106). */
  @Get('retention/runs')
  retentionRuns() {
    return this.retention.runs();
  }

  @Get('audit')
  search(@Query() query: AuditQueryDto) {
    return this.audit.search(query);
  }

  @Get('audit/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="audit-wayicar.csv"')
  @Header('Cache-Control', 'no-store')
  export(@Query() query: AuditExportDto) {
    return this.audit.exportCsv(query);
  }

  @Get('audit/integrity')
  integrity() {
    return this.audit.integrity();
  }

  @Get('audit/objects/:id')
  timeline(@Param('id') id: string) {
    return this.audit.timeline(id);
  }

  @Get('evidence-holds')
  listHolds(@Query() { active }: HoldQueryDto) {
    return this.holds.list(active === undefined ? undefined : active === 'true');
  }

  @Post('evidence-holds')
  placeHold(@CurrentUser() actor: AuthUser, @Body() dto: PlaceHoldDto) {
    return this.holds.place(actor.id, dto.objectType, dto.objectId, dto.reason);
  }

  @Post('evidence-holds/:id/lift')
  @HttpCode(HttpStatus.OK)
  liftHold(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() { reason }: ReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.holds.requestLift(actor.id, id, reason, client);
  }
}
