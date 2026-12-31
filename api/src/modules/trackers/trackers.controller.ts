import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import { TrackerStatus } from './entities/tracker.entity';
import {
  RegisterTrackerDto,
  RequestTrackerDto,
  StaffPositionDto,
  TrackerActivationDto,
} from './trackers.dto';
import { TrackersService } from './trackers.service';
import { Feature } from '../../settings/feature.guard';

const Id = () => Param('id', ParseUUIDPipe);

@Controller('me/vehicles/:id/tracker')
@Roles(UserRole.Owner)
export class MeVehicleTrackerController {
  constructor(private readonly trackers: TrackersService) {}

  @Get()
  view(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.trackers.ownerView(user.id, id);
  }

  @Post()
  @Feature('features.trackers')
  request(@CurrentUser() user: AuthUser, @Id() id: string, @Body() _: RequestTrackerDto) {
    return this.trackers.request(user.id, id);
  }

  @Put()
  activate(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() { active }: TrackerActivationDto,
  ) {
    return this.trackers.setActive(user.id, id, active);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.trackers.remove(user.id, id);
  }

  @Get('position')
  @Header('Cache-Control', 'no-store')
  position(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.trackers.ownerPosition(user.id, id);
  }
}

@Controller('bookings/:id/tracker')
export class BookingTrackerController {
  constructor(private readonly trackers: TrackersService) {}

  @Get()
  view(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.trackers.forBooking(user.id, id);
  }
}

@Controller('admin')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminTrackersController {
  constructor(private readonly trackers: TrackersService) {}

  @Get('trackers')
  list(
    @Query('status', new ParseEnumPipe(TrackerStatus, { optional: true })) status?: TrackerStatus,
  ) {
    return this.trackers.adminList(status);
  }

  @Put('vehicles/:id/tracker')
  @HttpCode(HttpStatus.NO_CONTENT)
  register(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() { deviceId }: RegisterTrackerDto,
  ) {
    return this.trackers.register(user.id, id, deviceId);
  }

  @Post('vehicles/:id/tracker/position')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  position(@CurrentUser() user: AuthUser, @Id() id: string, @Body() { reason }: StaffPositionDto) {
    return this.trackers.staffPosition(user.id, id, reason);
  }
}
