import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, Client, ClientContext, CurrentUser } from '../../common/auth/auth-user';
import { MfaCodeDto } from './auth.dto';
import { MfaService } from './mfa.service';

@Controller('me/mfa')
@Throttle({ default: { limit: 10, ttl: 60_000 } })
export class MfaController {
  constructor(private readonly mfa: MfaService) {}

  @Get()
  status(@CurrentUser() user: AuthUser) {
    return this.mfa.status(user.id);
  }

  @Post()
  start(@CurrentUser() user: AuthUser) {
    return this.mfa.start(user.id);
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  confirm(
    @CurrentUser() user: AuthUser,
    @Body() { code }: MfaCodeDto,
    @Client() client: ClientContext,
  ) {
    return this.mfa.confirm(user.id, user.sessionId, code, client);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  disable(
    @CurrentUser() user: AuthUser,
    @Body() { code }: MfaCodeDto,
    @Client() client: ClientContext,
  ) {
    return this.mfa.disable(user.id, code, client);
  }
}
