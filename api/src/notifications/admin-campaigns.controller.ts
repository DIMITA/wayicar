import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../common/auth/auth-user';
import { UserRole } from '../modules/users/entities/user.entity';
import { staffActor } from './admin-notifications.controller';
import { CampaignActor, CampaignsService } from './campaigns.service';
import {
  CampaignDto,
  CampaignReasonDto,
  SubmitCampaignDto,
  UpdateCampaignDto,
} from './notifications.dto';

const Id = () => Param('id', ParseUUIDPipe);

const actorOf = (user: AuthUser): CampaignActor => ({
  ...staffActor(user),
  id: user.id,
  roles: user.roles,
});

/** Campagnes et messages administratifs (MFC-09E §10) : support et administration. */
@Controller('admin/campaigns')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminCampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Get()
  list() {
    return this.campaigns.list();
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CampaignDto) {
    return this.campaigns.create(dto, actorOf(user));
  }

  @Get(':id')
  detail(@Id() id: string) {
    return this.campaigns.detail(id);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: UpdateCampaignDto) {
    return this.campaigns.update(id, dto, actorOf(user));
  }

  @Get(':id/preview')
  preview(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.campaigns.preview(id, actorOf(user));
  }

  @Post(':id/test')
  @HttpCode(200)
  test(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.campaigns.sendTest(id, actorOf(user));
  }

  @Post(':id/submit')
  @HttpCode(200)
  submit(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: SubmitCampaignDto) {
    return this.campaigns.submit(id, dto.confirmDuplicate ?? false, actorOf(user));
  }

  @Post(':id/approve')
  @Roles(UserRole.Admin)
  @HttpCode(200)
  approve(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.campaigns.approve(id, actorOf(user));
  }

  @Post(':id/suspend')
  @HttpCode(200)
  suspend(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: CampaignReasonDto) {
    return this.campaigns.suspend(id, staffActor(user), dto.reason);
  }

  @Post(':id/resume')
  @HttpCode(200)
  resume(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.campaigns.resume(id, staffActor(user));
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: CampaignReasonDto) {
    return this.campaigns.cancel(id, staffActor(user), dto.reason);
  }
}
