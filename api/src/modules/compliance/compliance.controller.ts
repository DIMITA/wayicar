import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import { ComplianceReviewService } from './compliance-review.service';
import { ComplianceAlertQueryDto, ComplianceReportDto, MoveAlertDto } from './compliance.dto';
import { AlertStatus } from './domain/alert-status';

@Controller('me/compliance')
export class MeComplianceController {
  constructor(private readonly reviews: ComplianceReviewService) {}

  @Get()
  status(@CurrentUser() user: AuthUser) {
    return this.reviews.statusOf(user.id);
  }
}

/** Le support instruit ; seul l'administrateur suspend un compte ou clôt une alerte. */
@Controller('admin/compliance')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminComplianceController {
  constructor(private readonly reviews: ComplianceReviewService) {}

  @Get('summary')
  summary() {
    return this.reviews.summary();
  }

  @Get('report')
  @Roles(UserRole.Admin)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="conformite.csv"')
  report(@Query() query: ComplianceReportDto) {
    return this.reviews.report(new Date(query.from), new Date(query.to));
  }

  @Get('alerts')
  list(@Query() { status, userId, page = 1, pageSize = 20 }: ComplianceAlertQueryDto) {
    return this.reviews.list(
      { ...(status && { status }), ...(userId && { userId }) },
      page,
      pageSize,
    );
  }

  @Get('alerts/:id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.reviews.detail(id);
  }

  @Post('alerts/:id/assign')
  @HttpCode(HttpStatus.OK)
  assign(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reviews.assign(actor.id, id);
  }

  @Post('alerts/:id/status')
  @HttpCode(HttpStatus.OK)
  move(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveAlertDto,
    @Client() client: ClientContext,
  ) {
    const decisive = [AlertStatus.AccountSuspended, AlertStatus.Closed].includes(dto.status);
    if (decisive && !actor.roles.includes(UserRole.Admin)) throw new ForbiddenException();
    return this.reviews.move(actor.id, id, dto, client);
  }
}
