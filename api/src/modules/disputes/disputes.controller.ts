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
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthUser, Client, ClientContext, CurrentUser } from '../../common/auth/auth-user';
import { IdempotencyInterceptor } from '../../common/idempotency/idempotency.interceptor';
import { DEFAULT_SETTINGS } from '../../settings/settings.service';
import { DisputeEvidenceService } from './dispute-evidence.service';
import { DisputeQueryService } from './dispute-query.service';
import {
  CreateDisputeDto,
  EvidenceDto,
  DisputeMessageDto,
  MyDisputesQueryDto,
  DisputeReasonDto,
} from './disputes.dto';
import { DisputesService } from './disputes.service';
import { toEvidenceView, toMessageView } from './disputes.view';

/** Marge au-dessus des limites métier pour laisser le service renvoyer DISPUTE_EVIDENCE_TOO_LARGE. */
const EVIDENCE_LIMIT = { fileSize: DEFAULT_SETTINGS['disputes.videoMaxBytes'] * 2 };

const Id = () => Param('id', ParseUUIDPipe);
const EvidenceId = () => Param('evidenceId', ParseUUIDPipe);

/** Litiges des parties (ECR-16 « Sinistres & litiges ») ; consultation ouverte à l'équipe. */
@Controller()
export class DisputesController {
  constructor(
    private readonly disputes: DisputesService,
    private readonly evidence: DisputeEvidenceService,
    private readonly query: DisputeQueryService,
  ) {}

  @Post('disputes')
  @UseInterceptors(IdempotencyInterceptor)
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateDisputeDto,
    @Client() client: ClientContext,
  ) {
    const dispute = await this.disputes.create(user, dto, client);
    return this.query.detail(user, dispute.id);
  }

  @Get('me/disputes')
  mine(@CurrentUser() user: AuthUser, @Query() query: MyDisputesQueryDto) {
    return this.query.mine(user, query.bookingId);
  }

  @Get('disputes/:id')
  detail(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.query.detail(user, id);
  }

  @Post('disputes/:id/evidence')
  @UseInterceptors(FileInterceptor('file', { limits: EVIDENCE_LIMIT }), IdempotencyInterceptor)
  async addEvidence(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: EvidenceDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Client() client: ClientContext,
  ) {
    return toEvidenceView(await this.evidence.upload(user, id, dto, file?.buffer, client), user.id);
  }

  @Delete('disputes/:id/evidence/:evidenceId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeEvidence(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @EvidenceId() evidenceId: string,
    @Client() client: ClientContext,
  ) {
    await this.evidence.remove(user, id, evidenceId, client);
  }

  @Get('disputes/:id/evidence/:evidenceId/file')
  @Header('Cache-Control', 'private, no-store')
  async evidenceFile(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @EvidenceId() evidenceId: string,
    @Client() client: ClientContext,
  ) {
    const file = await this.evidence.file(user, id, evidenceId, client);
    return new StreamableFile(file.content, { type: file.mime });
  }

  @Post('disputes/:id/messages')
  @UseInterceptors(IdempotencyInterceptor)
  async message(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: DisputeMessageDto,
    @Client() client: ClientContext,
  ) {
    return toMessageView(await this.disputes.postMessage(user, id, dto, client), user.id);
  }

  @Post('disputes/:id/info-response')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(IdempotencyInterceptor)
  async answerInfo(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: DisputeMessageDto,
    @Client() client: ClientContext,
  ) {
    await this.disputes.answerInfo(user, id, { message: dto.body }, client);
    return this.query.detail(user, id);
  }

  @Post('disputes/:id/accept')
  @HttpCode(HttpStatus.OK)
  async accept(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    await this.disputes.accept(user, id, client);
    return this.query.detail(user, id);
  }

  @Post('disputes/:id/appeal')
  @HttpCode(HttpStatus.OK)
  async appeal(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: DisputeReasonDto,
    @Client() client: ClientContext,
  ) {
    await this.disputes.appeal(user, id, dto, client);
    return this.query.detail(user, id);
  }
}
