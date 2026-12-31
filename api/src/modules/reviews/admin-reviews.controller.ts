import {
  Body,
  Controller,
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
import { notFound } from '../../common/errors/domain-error';
import { UserRole } from '../users/entities/user.entity';
import { ReputationSubject } from './entities/reputation.entity';
import { ReviewModerationService } from './review-moderation.service';
import { ReviewQueryService } from './review-query.service';
import {
  AdminCasesQueryDto,
  AdminReviewsQueryDto,
  CaseMessageDto,
  ReviewDecisionDto,
  InfoRequestDto,
  ReviewStatsQueryDto,
} from './reviews.dto';

const Id = () => Param('id', ParseUUIDPipe);

/** Back-office des avis (MFC-10B §9, MFC-10C, MFC-10E) : support et administration. */
@Controller('admin/reviews')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminReviewsController {
  constructor(private readonly query: ReviewQueryService) {}

  @Get()
  search(@Query() query: AdminReviewsQueryDto) {
    return this.query.search(query);
  }

  @Get('stats')
  stats(@Query() query: ReviewStatsQueryDto) {
    return this.query.stats(query.from, query.to);
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="avis.csv"')
  export(
    @CurrentUser() user: AuthUser,
    @Client() client: ClientContext,
    @Query() query: ReviewStatsQueryDto,
  ) {
    return this.query.exportCsv(user, client, query.from, query.to);
  }

  @Get(':id')
  detail(@Id() id: string) {
    return this.query.detail(id);
  }
}

/** Dossiers de signalement (MFC-10D). Le recours est tranché par l'administration. */
@Controller('admin/review-cases')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminReviewCasesController {
  constructor(private readonly moderation: ReviewModerationService) {}

  @Get()
  list(@Query() query: AdminCasesQueryDto) {
    return this.moderation.listCases(query);
  }

  @Get(':id')
  detail(@Id() id: string) {
    return this.moderation.caseDetail(id);
  }

  @Post(':id/assign')
  @HttpCode(HttpStatus.OK)
  assign(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.moderation.assign(user, id, client);
  }

  @Post(':id/request-info')
  @HttpCode(HttpStatus.OK)
  requestInfo(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: InfoRequestDto,
    @Client() client: ClientContext,
  ) {
    return this.moderation.requestInfo(user, id, dto, client);
  }

  @Post(':id/decide')
  @HttpCode(HttpStatus.OK)
  decide(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: ReviewDecisionDto,
    @Client() client: ClientContext,
  ) {
    return this.moderation.decide(user, id, dto, client);
  }
}

/** Sanctions (levée par l'administration) et recalcul forcé d'une réputation (MFC-10B §9). */
@Controller('admin')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminReputationController {
  constructor(
    private readonly moderation: ReviewModerationService,
    private readonly query: ReviewQueryService,
  ) {}

  @Get('users/:id/review-sanctions')
  sanctions(@Id() id: string) {
    return this.moderation.sanctionsOf(id);
  }

  @Post('review-sanctions/:id/lift')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.Admin)
  lift(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: CaseMessageDto,
    @Client() client: ClientContext,
  ) {
    return this.moderation.liftSanction(user, id, dto.message, client);
  }

  @Post('reputations/:type/:id/recompute')
  @HttpCode(HttpStatus.OK)
  recompute(@Param('type') type: string, @Id() id: string) {
    return this.query.recompute(subjectType(type), id);
  }
}

function subjectType(segment: string): ReputationSubject {
  const type = segment.toUpperCase();
  if (type === 'OWNER' || type === 'RENTER' || type === 'VEHICLE') return type;
  throw notFound('REPUTATION_SUBJECT_UNKNOWN', 'Utilisez owner, renter ou vehicle.');
}
