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
} from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Public } from '../../common/auth/auth-user';
import { ContractQueryService } from './contract-query.service';
import { ContractSharingService } from './contract-sharing.service';
import { ContractSigningService } from './contract-signing.service';
import {
  ContractListQueryDto,
  PdfQueryDto,
  RefuseDocumentDto,
  SignDocumentDto,
} from './contracts.dto';

const Id = () => Param('id', ParseUUIDPipe);

/**
 * Contrats côté parties (MFC-07A à E, G) : consultation, téléchargement, signature électronique,
 * refus, dossier de preuve simplifié, vérification d'intégrité.
 */
@Controller()
export class ContractsController {
  constructor(
    private readonly query: ContractQueryService,
    private readonly signing: ContractSigningService,
    private readonly sharing: ContractSharingService,
  ) {}

  @Get('bookings/:bookingId/contract')
  forBooking(
    @CurrentUser() user: AuthUser,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Client() client: ClientContext,
  ) {
    return this.query.forBooking(user, client, bookingId);
  }

  @Get('me/contracts')
  mine(@CurrentUser() user: AuthUser, @Query() query: ContractListQueryDto) {
    return this.query.listForUser(user, query);
  }

  @Get('contracts/documents/:id')
  document(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.query.document(user, client, id);
  }

  @Get('contracts/documents/:id/pdf')
  @Header('Cache-Control', 'no-store')
  async pdf(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Query() query: PdfQueryDto,
    @Client() client: ClientContext,
  ) {
    const file = await this.query.pdf(user, client, id, query.variant);
    return new StreamableFile(file.content, {
      type: 'application/pdf',
      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  @Get('contracts/documents/:id/proof')
  proof(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.query.proof(user, client, id);
  }

  @Get('contracts/documents/:id/integrity')
  integrity(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.query.integrity(user, client, id);
  }

  @Post('contracts/documents/:id/shares')
  share(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.sharing.create(user, client, id);
  }

  @Get('contracts/documents/:id/shares')
  shares(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.sharing.list(user, client, id);
  }

  @Delete('contracts/documents/:id/shares/:shareId')
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeShare(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Param('shareId', ParseUUIDPipe) shareId: string,
    @Client() client: ClientContext,
  ) {
    return this.sharing.revoke(user, client, id, shareId);
  }

  @Get('shared/contracts/:token')
  @Public()
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('X-Robots-Tag', 'noindex')
  async openShare(@Param('token') token: string, @Client() client: ClientContext) {
    const file = await this.sharing.open(token, client);
    return new StreamableFile(file.content, {
      type: 'application/pdf',
      disposition: `inline; filename="${file.filename}"`,
    });
  }

  @Post('contracts/documents/:id/signature-code')
  @HttpCode(HttpStatus.OK)
  requestCode(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.signing.requestCode(user, client, id);
  }

  @Post('contracts/documents/:id/sign')
  @HttpCode(HttpStatus.OK)
  async sign(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: SignDocumentDto,
    @Client() client: ClientContext,
  ) {
    await this.signing.sign(user, client, id, dto);
    return this.query.document(user, client, id);
  }

  @Post('contracts/documents/:id/refuse')
  @HttpCode(HttpStatus.OK)
  async refuse(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: RefuseDocumentDto,
    @Client() client: ClientContext,
  ) {
    await this.signing.refuse(user, client, id, dto);
    return this.query.document(user, client, id);
  }
}
