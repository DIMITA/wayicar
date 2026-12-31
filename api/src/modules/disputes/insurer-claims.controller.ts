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
  StreamableFile,
} from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import { InsurerAnswerDto, SendToInsurerDto } from './insurer-claims.dto';
import { InsurerClaimsService } from './insurer-claims.service';

const Id = () => Param('id', ParseUUIDPipe);

/** Sinistre transmis à l'assureur (MFC-11D §4) : dossier à envoyer, puis suivi de la réponse. */
@Controller('admin/disputes/:id')
@Roles(UserRole.Admin, UserRole.Support)
export class InsurerClaimsController {
  constructor(private readonly claims: InsurerClaimsService) {}

  @Get('insurer-file')
  @Header('Cache-Control', 'no-store')
  async file(@CurrentUser() user: AuthUser, @Client() client: ClientContext, @Id() id: string) {
    const { name, content } = await this.claims.file(user, client, id);
    return new StreamableFile(content, {
      type: 'application/zip',
      disposition: `attachment; filename="${name}"`,
    });
  }

  @Get('insurer-claims')
  list(@Id() id: string) {
    return this.claims.list(id);
  }

  @Post('insurer-claims')
  send(
    @CurrentUser() user: AuthUser,
    @Client() client: ClientContext,
    @Id() id: string,
    @Body() dto: SendToInsurerDto,
  ) {
    return this.claims.send(user, client, id, dto);
  }

  @Post('insurer-claims/:claimId/answer')
  @HttpCode(HttpStatus.OK)
  answer(
    @CurrentUser() user: AuthUser,
    @Client() client: ClientContext,
    @Id() disputeId: string,
    @Param('claimId', ParseUUIDPipe) claimId: string,
    @Body() dto: InsurerAnswerDto,
  ) {
    return this.claims.answer(user, client, { disputeId, claimId }, dto);
  }
}
