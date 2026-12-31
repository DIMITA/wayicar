import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthUser, Client, ClientContext, CurrentUser } from '../../common/auth/auth-user';
import { DomainError } from '../../common/errors/domain-error';
import { DEFAULT_SETTINGS } from '../../settings/settings.service';
import { ChangePasswordDto } from '../auth/auth.dto';
import { PasswordManagementService } from '../auth/password-management.service';
import { SecurityEventsService } from '../security-events/security-events.service';
import { AccountDataService } from './account-data.service';
import { AccountStatusService } from './account-status.service';
import {
  AddRoleDto,
  ChangeEmailDto,
  ProfileCodeDto,
  DeactivateDto,
  ProfileUpdatePreferencesDto,
  UpdateProfileDto,
} from './profile.dto';
import { ProfileService } from './profile.service';

/** Marge au-dessus de la limite métier pour laisser le service renvoyer FILE_TOO_LARGE. */
const UPLOAD_HARD_LIMIT = DEFAULT_SETTINGS['profile.photoMaxBytes'] * 2;

@Controller('me')
export class MeController {
  constructor(
    private readonly profile: ProfileService,
    private readonly accountStatus: AccountStatusService,
    private readonly accountData: AccountDataService,
    private readonly passwordManagement: PasswordManagementService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.profile.getMe(user.id);
  }

  @Patch()
  update(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProfileDto,
    @Client() client: ClientContext,
  ) {
    return this.profile.update(user.id, dto, client);
  }

  @Post('photo')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: UPLOAD_HARD_LIMIT } }))
  photo(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File | undefined) {
    if (!file) throw new DomainError('FILE_REQUIRED', 'Sélectionnez une photo à envoyer.');
    return this.profile.updatePhoto(user.id, file.buffer);
  }

  @Post('roles')
  @HttpCode(HttpStatus.OK)
  addRole(@CurrentUser() user: AuthUser, @Body() dto: AddRoleDto, @Client() client: ClientContext) {
    return this.profile.addRole(user.id, dto.role, client);
  }

  @Put('email')
  @HttpCode(HttpStatus.ACCEPTED)
  async changeEmail(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangeEmailDto,
    @Client() client: ClientContext,
  ) {
    await this.profile.requestEmailChange(user.id, dto.email, client);
  }

  @Post('email/verification')
  @HttpCode(HttpStatus.ACCEPTED)
  async sendEmailVerification(@CurrentUser() user: AuthUser) {
    await this.profile.sendEmailVerification(user.id);
  }

  @Post('email/verification/confirm')
  @HttpCode(HttpStatus.OK)
  confirmEmail(
    @CurrentUser() user: AuthUser,
    @Body() dto: ProfileCodeDto,
    @Client() client: ClientContext,
  ) {
    return this.profile.confirmEmail(user.id, dto.code, client);
  }

  @Post('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Client() client: ClientContext,
  ) {
    await this.passwordManagement.change(
      user.id,
      user.sessionId,
      dto.currentPassword,
      dto.newPassword,
      client,
    );
  }

  @Get('settings')
  preferences(@CurrentUser() user: AuthUser) {
    return this.profile.getPreferences(user.id);
  }

  @Patch('settings')
  updatePreferences(@CurrentUser() user: AuthUser, @Body() dto: ProfileUpdatePreferencesDto) {
    return this.profile.updatePreferences(user.id, dto);
  }

  @Post('settings/reset')
  @HttpCode(HttpStatus.OK)
  resetPreferences(@CurrentUser() user: AuthUser) {
    return this.profile.resetPreferences(user.id);
  }

  @Post('deactivate')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deactivate(
    @CurrentUser() user: AuthUser,
    @Body() dto: DeactivateDto,
    @Client() client: ClientContext,
  ) {
    await this.accountStatus.deactivate(user.id, dto.password, client);
  }

  /** Copie de ses données (MFC-12M). Le mot de passe protège d'une session restée ouverte. */
  @Post('data-export')
  @HttpCode(HttpStatus.OK)
  exportData(
    @CurrentUser() user: AuthUser,
    @Body() dto: DeactivateDto,
    @Client() client: ClientContext,
  ) {
    return this.accountData.export(user.id, dto.password, client);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAccount(
    @CurrentUser() user: AuthUser,
    @Body() dto: DeactivateDto,
    @Client() client: ClientContext,
  ) {
    return this.accountData.deleteOwn(user.id, dto.password, client);
  }

  @Get('security-events')
  securityHistory(@CurrentUser() user: AuthUser) {
    return this.securityEvents.listForUser(user.id);
  }
}
