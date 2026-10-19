import { Body, Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { AccountStatusService } from './account-status.service';
import { UserRole } from './entities/user.entity';
import { ReactivateUserDto, SuspendUserDto } from './profile.dto';

@Controller('admin/users')
@Roles(UserRole.Admin)
export class AdminUsersController {
  constructor(private readonly accountStatus: AccountStatusService) {}

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  suspend(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) userId: string,
    @Body() dto: SuspendUserDto,
    @Client() client: ClientContext,
  ) {
    return this.accountStatus.suspend(
      admin.id,
      userId,
      dto.reason,
      dto.until ? new Date(dto.until) : null,
      client,
    );
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  reactivate(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) userId: string,
    @Body() dto: ReactivateUserDto,
    @Client() client: ClientContext,
  ) {
    return this.accountStatus.reactivate(admin.id, userId, dto.reason, client);
  }
}
