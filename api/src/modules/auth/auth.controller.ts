import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, Client, ClientContext, CurrentUser, Public } from '../../common/auth/auth-user';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import {
  CompleteRegistrationDto,
  ForgotPasswordDto,
  LoginDto,
  OtpLoginDto,
  PhoneCodeDto,
  PhoneDto,
  RefreshDto,
  ResetPasswordDto,
} from './auth.dto';
import { SessionRevocationReason } from './entities/session.entity';
import { LoginService } from './login.service';
import { NEUTRAL_RESET_MESSAGE, PasswordManagementService } from './password-management.service';
import { RegistrationService } from './registration.service';
import { SessionService } from './session.service';

const SENSITIVE = { default: { limit: 10, ttl: 60_000 } };

@Controller('auth')
@Throttle(SENSITIVE)
export class AuthController {
  constructor(
    private readonly registration: RegistrationService,
    private readonly login: LoginService,
    private readonly passwordManagement: PasswordManagementService,
    private readonly sessions: SessionService,
    private readonly securityEvents: SecurityEventsService,
    private readonly notifications: NotificationService,
  ) {}

  @Public()
  @Post('registration/start')
  @HttpCode(HttpStatus.ACCEPTED)
  startRegistration(@Body() dto: PhoneDto) {
    return this.registration.start(dto.phone);
  }

  @Public()
  @Post('registration/verify')
  @HttpCode(HttpStatus.OK)
  verifyRegistration(@Body() dto: PhoneCodeDto) {
    return this.registration.verifyPhone(dto.phone, dto.code);
  }

  @Public()
  @Post('registration/complete')
  completeRegistration(@Body() dto: CompleteRegistrationDto, @Client() client: ClientContext) {
    return this.registration.complete(dto, client);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  loginWithPassword(@Body() dto: LoginDto, @Client() client: ClientContext) {
    return this.login.withPassword(dto.identifier, dto.password, client, dto.mfaCode);
  }

  @Public()
  @Post('login/otp/request')
  @HttpCode(HttpStatus.ACCEPTED)
  async requestLoginOtp(@Body() dto: PhoneDto): Promise<void> {
    await this.login.requestOtp(dto.phone);
  }

  @Public()
  @Post('login/otp/verify')
  @HttpCode(HttpStatus.OK)
  loginWithOtp(@Body() dto: OtpLoginDto, @Client() client: ClientContext) {
    return this.login.withOtp(dto.phone, dto.code, client, dto.mfaCode);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshDto, @Client() client: ClientContext) {
    return this.sessions.rotate(dto.refreshToken, client);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@CurrentUser() user: AuthUser, @Client() client: ClientContext): Promise<void> {
    await this.sessions.revoke(user.sessionId, SessionRevocationReason.Logout);
    await this.securityEvents.record({
      type: SecurityEventType.Logout,
      userId: user.id,
      client,
    });
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logoutAll(@CurrentUser() user: AuthUser, @Client() client: ClientContext): Promise<void> {
    await this.sessions.revokeAll(user.id, SessionRevocationReason.LogoutAll);
    await this.securityEvents.record({
      type: SecurityEventType.LogoutAll,
      userId: user.id,
      client,
    });
    await this.notifications.notify({
      userId: user.id,
      template: NotificationTemplate.SessionsRevoked,
    });
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Client() client: ClientContext) {
    await this.passwordManagement.forgot(dto.identifier, client);
    return { message: NEUTRAL_RESET_MESSAGE };
  }

  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Client() client: ClientContext,
  ): Promise<void> {
    await this.passwordManagement.reset(dto.identifier, dto.code, dto.newPassword, client);
  }
}
