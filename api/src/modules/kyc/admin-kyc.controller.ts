import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import {
  DecisionCommentDto,
  KycQueueQueryDto,
  RejectKycDto,
  RequestKycInformationDto,
} from './kyc.dto';
import { KycExpiryService } from './kyc-expiry.service';
import { KycReviewService } from './kyc-review.service';

enum Side {
  Front = 'FRONT',
  Back = 'BACK',
}

/**
 * Revue manuelle (MFC-02 §8) : consultation et demande de compléments pour le support,
 * validation, refus, suspension et révocation réservés à l'administrateur.
 */
@Controller('admin/kyc')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminKycController {
  constructor(
    private readonly review: KycReviewService,
    private readonly expiry: KycExpiryService,
  ) {}

  @Get('files')
  queue(@Query() query: KycQueueQueryDto) {
    return this.review.queue(query.status);
  }

  @Get('files/:id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.review.detail(id);
  }

  @Get('documents/:id/:side')
  @Header('Cache-Control', 'no-store')
  async image(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('side', new ParseEnumPipe(Side)) side: Side,
    @Client() client: ClientContext,
  ) {
    const { content, mime } = await this.review.readImage(actor.id, id, side, client);
    // Un PDF peut embarquer du script : téléchargé plutôt qu'ouvert dans le navigateur du relecteur.
    const disposition = mime === 'application/pdf' ? 'attachment; filename="piece.pdf"' : 'inline';
    return new StreamableFile(content, { type: mime, disposition });
  }

  @Post('files/:id/request-info')
  @HttpCode(HttpStatus.OK)
  requestInformation(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RequestKycInformationDto,
    @Client() client: ClientContext,
  ) {
    return this.review.requestInformation(actor.id, id, dto.documents, dto.message, client);
  }

  @Post('files/:id/approve')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  approve(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionCommentDto,
    @Client() client: ClientContext,
  ) {
    return this.review.approve(actor.id, id, dto.comment, client);
  }

  @Post('files/:id/reject')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  reject(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectKycDto,
    @Client() client: ClientContext,
  ) {
    return this.review.reject(actor.id, id, dto.reason, dto.comment, dto.final ?? false, client);
  }

  @Post('files/:id/close')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  close(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionCommentDto,
    @Client() client: ClientContext,
  ) {
    return this.review.close(actor.id, id, dto.comment, client);
  }

  @Post('files/:id/suspend')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  suspend(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionCommentDto,
    @Client() client: ClientContext,
  ) {
    return this.review.suspend(actor.id, id, dto.comment, client);
  }

  @Post('files/:id/reactivate')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  reactivate(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionCommentDto,
    @Client() client: ClientContext,
  ) {
    return this.review.reactivate(actor.id, id, dto.comment, client);
  }

  @Post('files/:id/revoke')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  revoke(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionCommentDto,
    @Client() client: ClientContext,
  ) {
    return this.review.revoke(actor.id, id, dto.comment, client);
  }

  /** Déclenchement manuel tant qu'aucun planificateur n'est en place. */
  @Post('maintenance/expiry')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  runExpiry() {
    return this.expiry.runMaintenance();
  }
}
