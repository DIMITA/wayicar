import {
  Body,
  Controller,
  Delete,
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
import { BookingJobRunner } from '../bookings/booking-jobs';
import { UserRole } from '../users/entities/user.entity';
import { DisputeEvidenceService } from './dispute-evidence.service';
import { DisputeInstructionService } from './dispute-instruction.service';
import { DisputeQueryService } from './dispute-query.service';
import { Dispute } from './entities/dispute.entity';
import {
  AdminDisputesQueryDto,
  AppealDecisionDto,
  AssignDto,
  DisputePeriodQueryDto,
  QualifyDto,
  DisputeReasonDto,
  RecommendDto,
  RequestInfoDto,
} from './disputes.dto';
import { toEvidenceView } from './disputes.view';

const Id = () => Param('id', ParseUUIDPipe);
const EvidenceId = () => Param('evidenceId', ParseUUIDPipe);

/**
 * Instruction des litiges par l'équipe (MFC-11A §9, MFC-11B §9, MFC-11C §9, MFC-11D §9, MFC-11E) :
 * support et administration ; annulation, recours, suppression définitive et restauration
 * réservés à l'administration (contrôlés par le service).
 */
@Controller('admin/disputes')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminDisputesController {
  constructor(
    private readonly instruction: DisputeInstructionService,
    private readonly evidence: DisputeEvidenceService,
    private readonly query: DisputeQueryService,
    private readonly jobs: BookingJobRunner,
  ) {}

  @Get()
  search(@CurrentUser() user: AuthUser, @Query() query: AdminDisputesQueryDto) {
    return this.query.search(user, query);
  }

  @Get('stats')
  stats(@Query() query: DisputePeriodQueryDto) {
    return this.query.stats(query);
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="litiges.csv"')
  export(
    @CurrentUser() user: AuthUser,
    @Client() client: ClientContext,
    @Query() query: DisputePeriodQueryDto,
  ) {
    return this.query.exportCsv(user, client, query);
  }

  /** Rattrapage manuel des échéances (SLA, compléments, exécutions, clôtures). */
  @Post('maintenance/sweep')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async sweep() {
    return (await this.jobs.sweep()).disputes;
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.query.staffView(user, id);
  }

  @Get(':id/journal')
  journal(@Id() id: string) {
    return this.query.journalOf(id);
  }

  @Post(':id/qualify')
  @HttpCode(HttpStatus.OK)
  qualify(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: QualifyDto,
    @Client() client: ClientContext,
  ) {
    return this.view(user, this.instruction.qualify(user, id, dto, client));
  }

  @Post(':id/assign')
  @HttpCode(HttpStatus.OK)
  assign(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: AssignDto,
    @Client() client: ClientContext,
  ) {
    return this.view(user, this.instruction.assign(user, id, dto, client));
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: DisputeReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.view(user, this.instruction.reject(user, id, dto, client));
  }

  @Post(':id/request-info')
  @HttpCode(HttpStatus.OK)
  requestInfo(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: RequestInfoDto,
    @Client() client: ClientContext,
  ) {
    return this.view(user, this.instruction.requestInfo(user, id, dto, client));
  }

  @Post(':id/mediation')
  @HttpCode(HttpStatus.OK)
  mediation(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.view(user, this.instruction.startMediation(user, id, client));
  }

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  suspend(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: DisputeReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.view(user, this.instruction.suspend(user, id, dto, client));
  }

  @Post(':id/resume')
  @HttpCode(HttpStatus.OK)
  resume(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.view(user, this.instruction.resume(user, id, client));
  }

  @Post(':id/recommend')
  @HttpCode(HttpStatus.OK)
  recommend(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: RecommendDto,
    @Client() client: ClientContext,
  ) {
    return this.view(user, this.instruction.recommend(user, id, dto, client));
  }

  @Post(':id/send-back')
  @HttpCode(HttpStatus.OK)
  sendBack(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: DisputeReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.view(user, this.instruction.sendBack(user, id, dto, client));
  }

  @Post(':id/validate')
  @HttpCode(HttpStatus.OK)
  validate(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.view(user, this.instruction.validate(user, id, client));
  }

  @Post(':id/cancel-decision')
  @HttpCode(HttpStatus.OK)
  cancelDecision(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: DisputeReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.view(user, this.instruction.cancelDecision(user, id, dto, client));
  }

  @Post(':id/appeal-decision')
  @HttpCode(HttpStatus.OK)
  appealDecision(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: AppealDecisionDto,
    @Client() client: ClientContext,
  ) {
    return this.view(user, this.instruction.decideAppeal(user, id, dto, client));
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  restore(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.view(user, this.instruction.restore(user, id, client));
  }

  @Post(':id/evidence/:evidenceId/validate')
  @HttpCode(HttpStatus.OK)
  async validateEvidence(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @EvidenceId() evidenceId: string,
    @Client() client: ClientContext,
  ) {
    return toEvidenceView(
      await this.evidence.review(user, id, evidenceId, { validated: true }, client),
      user.id,
    );
  }

  @Post(':id/evidence/:evidenceId/reject')
  @HttpCode(HttpStatus.OK)
  async rejectEvidence(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @EvidenceId() evidenceId: string,
    @Body() dto: DisputeReasonDto,
    @Client() client: ClientContext,
  ) {
    const evidence = await this.evidence.review(
      user,
      id,
      evidenceId,
      { validated: false, reason: dto.reason },
      client,
    );
    return toEvidenceView(evidence, user.id);
  }

  @Delete(':id/evidence/:evidenceId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async purgeEvidence(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @EvidenceId() evidenceId: string,
    @Body() dto: DisputeReasonDto,
    @Client() client: ClientContext,
  ) {
    await this.evidence.purge(user, id, evidenceId, dto, client);
  }

  private async view(user: AuthUser, action: Promise<Dispute>) {
    const dispute = await action;
    return this.query.staffView(user, dispute.id);
  }
}
