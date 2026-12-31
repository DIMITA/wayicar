import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser, CurrentUser, Roles } from '../common/auth/auth-user';
import { notFound } from '../common/errors/domain-error';
import { User, UserRole } from '../modules/users/entities/user.entity';
import { NotificationActor } from './notification-journal';
import { NotificationAdminService } from './notification-admin.service';
import {
  AdminNotificationQueryDto,
  ResendDto,
  NotificationStatsQueryDto,
  TemplateVersionDto,
  NotificationUpdatePreferencesDto,
} from './notifications.dto';
import { NotificationPreferencesService } from './preferences.service';
import { TemplateCatalogService } from './template-catalog.service';

const Id = () => Param('id', ParseUUIDPipe);

export const staffActor = (user: AuthUser): NotificationActor => ({
  id: user.id,
  role: user.roles.includes(UserRole.Admin) ? 'ADMIN' : 'SUPPORT',
});

/** Historique, relance, export et modèles (MFC-09A, 09F) : support et administration. */
@Controller('admin')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminNotificationsController {
  constructor(
    private readonly admin: NotificationAdminService,
    private readonly templates: TemplateCatalogService,
    private readonly preferences: NotificationPreferencesService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  @Get('notifications')
  search(@Query() query: AdminNotificationQueryDto) {
    return this.admin.search(query);
  }

  @Get('notifications/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="notifications-wayicar.csv"')
  @Header('Cache-Control', 'no-store')
  export(@CurrentUser() user: AuthUser, @Query() query: AdminNotificationQueryDto) {
    return this.admin.exportCsv(query, staffActor(user));
  }

  @Get('notifications/stats')
  stats(@Query() query: NotificationStatsQueryDto) {
    return this.admin.stats(query);
  }

  @Post('notifications/purge')
  @Roles(UserRole.Admin)
  @HttpCode(200)
  purge(@CurrentUser() user: AuthUser) {
    return this.admin.purge(staffActor(user));
  }

  @Get('notifications/:id')
  detail(@Id() id: string) {
    return this.admin.detail(id);
  }

  @Post('notifications/:id/resend')
  @HttpCode(200)
  resend(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: ResendDto) {
    return this.admin.resend(id, dto.channels, staffActor(user));
  }

  @Delete('notifications/:id')
  @Roles(UserRole.Admin)
  @HttpCode(204)
  hardDelete(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.admin.hardDelete(id, staffActor(user));
  }

  @Get('notification-templates')
  async listTemplates() {
    return { items: await this.templates.list() };
  }

  @Get('notification-templates/:code/versions')
  async templateVersions(@Param('code') code: string) {
    return { items: await this.templates.history(code) };
  }

  @Post('notification-templates/:code/versions')
  @Roles(UserRole.Admin)
  createVersion(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
    @Body() dto: TemplateVersionDto,
  ) {
    return this.templates.createVersion(code, dto.subject, dto.body, staffActor(user));
  }

  @Post('notification-templates/:code/versions/:version/activate')
  @Roles(UserRole.Admin)
  @HttpCode(200)
  activateVersion(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
    @Param('version', ParseIntPipe) version: number,
  ) {
    return this.templates.activate(code, version, staffActor(user));
  }

  @Get('users/:id/notification-preferences')
  async userPreferences(@Id() id: string) {
    return this.preferences.view(id, (await this.user(id)).phone);
  }

  /** MFC-09B §9 : seule l'administration modifie les préférences d'un autre utilisateur. */
  @Patch('users/:id/notification-preferences')
  @Roles(UserRole.Admin)
  async updateUserPreferences(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: NotificationUpdatePreferencesDto,
  ) {
    const target = await this.user(id);
    const { version, ...update } = dto;
    await this.preferences.update(id, update, { id: user.id, role: 'ADMIN' }, version);
    return this.preferences.view(id, target.phone);
  }

  private async user(id: string): Promise<User> {
    const user = await this.users.findOneBy({ id });
    if (!user) throw notFound('USER_NOT_FOUND', 'Utilisateur introuvable.');
    return user;
  }
}
