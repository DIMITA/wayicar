import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import { InspectionAdminService } from './inspection-admin.service';
import { AdminInspectionQueryDto, CorrectionDto, InspectionReasonDto } from './inspections.dto';

const Id = () => Param('id', ParseUUIDPipe);
const MediaId = () => Param('mediaId', ParseUUIDPipe);

/** Back-office des états des lieux : support et administration ; corrections par l'administration. */
@Controller('admin/inspections')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminInspectionsController {
  constructor(private readonly admin: InspectionAdminService) {}

  @Get()
  search(@Query() query: AdminInspectionQueryDto) {
    return this.admin.search(query);
  }

  @Get(':id')
  detail(@Id() id: string) {
    return this.admin.detail(id);
  }

  @Post(':id/corrections')
  @Roles(UserRole.Admin)
  correct(
    @CurrentUser() user: AuthUser,
    @Client() client: ClientContext,
    @Id() id: string,
    @Body() dto: CorrectionDto,
  ) {
    return this.admin.correct(user, client, id, dto);
  }

  @Post(':id/validate')
  validate(
    @CurrentUser() user: AuthUser,
    @Client() client: ClientContext,
    @Id() id: string,
    @Body() dto: InspectionReasonDto,
  ) {
    return this.admin.validate(user, client, id, dto);
  }

  @Delete(':id/media/:mediaId')
  @Roles(UserRole.Admin)
  deleteMedia(
    @CurrentUser() user: AuthUser,
    @Client() client: ClientContext,
    @Id() id: string,
    @MediaId() mediaId: string,
    @Body() dto: InspectionReasonDto,
  ) {
    return this.admin.deleteMedia(user, client, id, mediaId, dto);
  }

  @Post(':id/media/:mediaId/restore')
  restoreMedia(
    @CurrentUser() user: AuthUser,
    @Client() client: ClientContext,
    @Id() id: string,
    @MediaId() mediaId: string,
    @Body() dto: InspectionReasonDto,
  ) {
    return this.admin.restoreMedia(user, client, id, mediaId, dto);
  }
}
