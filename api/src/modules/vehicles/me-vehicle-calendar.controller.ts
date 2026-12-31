import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/auth-user';
import { Delegable, FleetPermission } from '../../common/auth/delegation';
import { UserRole } from '../users/entities/user.entity';
import { VehicleCalendarService } from './vehicle-calendar.service';
import { VehicleMaintenanceService } from './vehicle-maintenance.service';
import {
  BlockDto,
  ExtendMaintenanceDto,
  MaintenanceDto,
  VehiclePeriodQueryDto,
  ResolveMaintenanceDto,
} from './vehicles.dto';

const Id = () => Param('id', ParseUUIDPipe);
const MaintenanceId = () => Param('maintenanceId', ParseUUIDPipe);

/** Calendrier et blocages (MFC-03D), maintenances et incidents (MFC-03H). */
@Controller('me/vehicles/:id')
@Roles(UserRole.Owner)
@Delegable(FleetPermission.Calendar)
export class MeVehicleCalendarController {
  constructor(
    private readonly calendar: VehicleCalendarService,
    private readonly maintenance: VehicleMaintenanceService,
  ) {}

  @Get('calendar')
  calendarView(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Query() query: VehiclePeriodQueryDto,
  ) {
    return this.calendar.ownerCalendar(user.id, id, query);
  }

  @Post('blocks')
  createBlock(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: BlockDto) {
    return dto.repeat
      ? this.calendar.createSeries(user.id, id, dto, dto.repeat)
      : this.calendar.createBlock(user.id, id, dto);
  }

  @Delete('blocks/:blockId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeBlock(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Param('blockId', ParseUUIDPipe) blockId: string,
    @Query('series') series?: string,
  ) {
    return series === 'true'
      ? this.calendar.removeSeries(user.id, id, blockId)
      : this.calendar.removeBlock(user.id, id, blockId);
  }

  @Get('maintenances')
  maintenances(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.maintenance.list(asOwner(user), id);
  }

  @Post('maintenances')
  createMaintenance(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: MaintenanceDto) {
    return this.maintenance.create(asOwner(user), id, dto);
  }

  @Patch('maintenances/:maintenanceId')
  extend(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @MaintenanceId() maintenanceId: string,
    @Body() dto: ExtendMaintenanceDto,
  ) {
    return this.maintenance.extend(asOwner(user), id, maintenanceId, new Date(dto.endAt));
  }

  @Post('maintenances/:maintenanceId/resolve')
  @HttpCode(HttpStatus.OK)
  resolve(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @MaintenanceId() maintenanceId: string,
    @Body() dto: ResolveMaintenanceDto,
  ) {
    return this.maintenance.resolve(asOwner(user), id, maintenanceId, dto.resolution);
  }

  @Post('maintenances/:maintenanceId/close')
  @HttpCode(HttpStatus.OK)
  close(@CurrentUser() user: AuthUser, @Id() id: string, @MaintenanceId() maintenanceId: string) {
    return this.maintenance.close(asOwner(user), id, maintenanceId);
  }
}

/** Sous /me, on agit en propriétaire même avec un rôle d'équipe. */
const asOwner = (user: AuthUser): AuthUser => ({ ...user, roles: [UserRole.Owner] });
