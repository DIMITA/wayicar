import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser, CurrentUser } from '../common/auth/auth-user';
import { User } from '../modules/users/entities/user.entity';
import { InboxService } from './inbox.service';
import {
  InboxQueryDto,
  ReadAllDto,
  RegisterDeviceDto,
  NotificationUpdatePreferencesDto,
} from './notifications.dto';
import { NotificationPreferencesService } from './preferences.service';
import { PushDevicesService } from './push-devices.service';

const Id = () => Param('id', ParseUUIDPipe);

/** Centre de notifications, préférences et appareils de l'utilisateur connecté (MFC-09B, 09D). */
@Controller()
export class NotificationsController {
  constructor(
    private readonly inbox: InboxService,
    private readonly preferences: NotificationPreferencesService,
    private readonly devices: PushDevicesService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  @Get('notifications')
  list(@CurrentUser() user: AuthUser, @Query() query: InboxQueryDto) {
    return this.inbox.list(user.id, query);
  }

  @Get('notifications/unread-count')
  async unreadCount(@CurrentUser() user: AuthUser) {
    return { unreadCount: await this.inbox.unreadCount(user.id) };
  }

  @Post('notifications/read-all')
  @HttpCode(200)
  readAll(@CurrentUser() user: AuthUser, @Body() dto: ReadAllDto) {
    return this.inbox.readAll(user.id, dto.category);
  }

  @Get('notifications/:id')
  get(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.inbox.get(user.id, id);
  }

  @Post('notifications/:id/read')
  @HttpCode(200)
  read(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.inbox.act(user.id, id, 'read');
  }

  @Post('notifications/:id/unread')
  @HttpCode(200)
  unread(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.inbox.act(user.id, id, 'unread');
  }

  @Post('notifications/:id/archive')
  @HttpCode(200)
  archive(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.inbox.act(user.id, id, 'archive');
  }

  @Post('notifications/:id/unarchive')
  @HttpCode(200)
  unarchive(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.inbox.act(user.id, id, 'unarchive');
  }

  @Delete('notifications/:id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Id() id: string) {
    await this.inbox.act(user.id, id, 'delete');
  }

  @Get('me/notification-preferences')
  async preferencesOf(@CurrentUser() user: AuthUser) {
    return this.preferences.view(user.id, await this.phoneOf(user.id));
  }

  @Patch('me/notification-preferences')
  async updatePreferences(
    @CurrentUser() user: AuthUser,
    @Body() dto: NotificationUpdatePreferencesDto,
  ) {
    const { version, ...update } = dto;
    await this.preferences.update(user.id, update, { id: user.id, role: 'USER' }, version);
    return this.preferencesOf(user);
  }

  @Post('me/notification-preferences/reset')
  @HttpCode(200)
  async resetPreferences(@CurrentUser() user: AuthUser) {
    await this.preferences.reset(user.id, { id: user.id, role: 'USER' });
    return this.preferencesOf(user);
  }

  @Get('me/notification-preferences/history')
  async preferencesHistory(@CurrentUser() user: AuthUser) {
    const changes = await this.preferences.history(user.id);
    return {
      items: changes.map((change) => ({
        actorRole: change.actorRole,
        reset: change.reset,
        before: change.before,
        after: change.after,
        occurredAt: change.occurredAt,
      })),
    };
  }

  @Post('me/push-devices')
  registerDevice(@CurrentUser() user: AuthUser, @Body() dto: RegisterDeviceDto) {
    return this.devices.register(user.id, dto.token, dto.platform);
  }

  @Delete('me/push-devices/:id')
  @HttpCode(204)
  removeDevice(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.devices.remove(user.id, id);
  }

  private async phoneOf(userId: string): Promise<string> {
    return (await this.users.findOneByOrFail({ id: userId })).phone;
  }
}
