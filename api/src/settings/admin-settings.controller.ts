import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { IsDefined } from 'class-validator';
import { AuthUser, CurrentUser, Roles } from '../common/auth/auth-user';
import { UserRole } from '../modules/users/entities/user.entity';
import { AdministrableSettingsService } from './administrable-settings.service';

export class ChangeSettingDto {
  /** Type et bornes vérifiés selon le réglage. */
  @IsDefined()
  value: unknown;
}

/** Réglages de la plateforme (MFC-16, D-094). Seule l'administration les modifie. */
@Controller('admin/settings')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminSettingsController {
  constructor(private readonly settings: AdministrableSettingsService) {}

  @Get()
  list() {
    return this.settings.list();
  }

  @Get(':key/history')
  history(@Param('key') key: string) {
    return this.settings.history(key);
  }

  @Patch(':key')
  @Roles(UserRole.Admin)
  change(@CurrentUser() user: AuthUser, @Param('key') key: string, @Body() dto: ChangeSettingDto) {
    return this.settings.change(key, dto.value, user.id);
  }
}
