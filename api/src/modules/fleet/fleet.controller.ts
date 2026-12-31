import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/auth-user';
import { Delegable, FleetPermission } from '../../common/auth/delegation';
import { UserRole } from '../users/entities/user.entity';
import { FleetMembersService } from './fleet-members.service';
import { FleetVehiclesService } from './fleet-vehicles.service';
import { BulkBlockDto, BulkPricingDto, FleetPermissionsDto, InviteManagerDto } from './fleet.dto';
import { Feature } from '../../settings/feature.guard';

const Id = () => Param('id', ParseUUIDPipe);
const IMPORT_LIMIT = { fileSize: 1024 * 1024, files: 1 };

/** Gestion d'un parc de plusieurs véhicules (WF-36). */
@Controller('me/fleet')
@Roles(UserRole.Owner)
export class FleetController {
  constructor(
    private readonly members: FleetMembersService,
    private readonly vehicles: FleetVehiclesService,
  ) {}

  @Get('members')
  list(@CurrentUser() user: AuthUser) {
    return this.members.list(user.id);
  }

  @Post('members')
  @Feature('features.fleet')
  invite(@CurrentUser() user: AuthUser, @Body() dto: InviteManagerDto) {
    return this.members.invite(user.id, dto);
  }

  @Put('members/:id')
  permissions(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() { permissions }: FleetPermissionsDto,
  ) {
    return this.members.setPermissions(user.id, id, permissions);
  }

  @Delete('members/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.members.remove(user.id, id);
  }

  /** Ce que les gestionnaires ont fait en mon nom. */
  @Get('actions')
  actions(@CurrentUser() user: AuthUser) {
    return this.members.history(user.id);
  }

  @Post('vehicles/import')
  @HttpCode(HttpStatus.OK)
  @Delegable(FleetPermission.Vehicles)
  @UseInterceptors(FileInterceptor('file', { limits: IMPORT_LIMIT }))
  import(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File | undefined) {
    return this.vehicles.importFile(user.id, file?.buffer);
  }

  @Post('pricing')
  @HttpCode(HttpStatus.OK)
  @Delegable(FleetPermission.Pricing)
  pricing(@CurrentUser() user: AuthUser, @Body() dto: BulkPricingDto) {
    return this.vehicles.updatePricing(user.id, dto);
  }

  @Post('blocks')
  @HttpCode(HttpStatus.OK)
  @Delegable(FleetPermission.Calendar)
  block(@CurrentUser() user: AuthUser, @Body() dto: BulkBlockDto) {
    return this.vehicles.block(user.id, dto);
  }
}

/** Parcs que je gère pour d'autres : ouvert à tout compte. */
@Controller('me/fleet-memberships')
export class FleetMembershipsController {
  constructor(private readonly members: FleetMembersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.members.memberships(user.id);
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.NO_CONTENT)
  accept(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.members.answer(user.id, id, true);
  }

  @Post(':id/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  decline(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.members.answer(user.id, id, false);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  leave(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.members.leave(user.id, id);
  }
}
