import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth/auth-user';
import { Delegable, FleetPermission } from '../../common/auth/delegation';
import { UserRole } from '../users/entities/user.entity';
import { VehicleCalendarSyncService } from './vehicle-calendar-sync.service';
import { VehiclePromoCodesService } from './vehicle-promo-codes.service';
import { VehicleServicePlansService } from './vehicle-service-plans.service';
import {
  DuplicateVehicleDto,
  MaintenanceCostsDto,
  PromoCodeDto,
  ServiceDoneDto,
  ServicePlanDto,
} from './vehicles.dto';
import { VehiclesService } from './vehicles.service';
import { Feature } from '../../settings/feature.guard';

const Id = () => Param('id', ParseUUIDPipe);
const PlanId = () => Param('planId', ParseUUIDPipe);
const MaintenanceId = () => Param('maintenanceId', ParseUUIDPipe);
const ICAL_LIMIT = { fileSize: 1024 * 1024, files: 1 };
const INVOICE_LIMIT = { fileSize: 8 * 1024 * 1024, files: 1 };

/** Gestion courante d'un véhicule (MFC-12B, C, I). */
@Controller('me/vehicles/:id')
@Roles(UserRole.Owner)
@Delegable(FleetPermission.Calendar)
export class MeVehiclePlanningController {
  constructor(
    private readonly vehicles: VehiclesService,
    private readonly sync: VehicleCalendarSyncService,
    private readonly plans: VehicleServicePlansService,
  ) {}

  @Post('duplicate')
  @Delegable(FleetPermission.Vehicles)
  duplicate(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: DuplicateVehicleDto) {
    return this.vehicles.duplicate(user.id, id, dto.plateNumber);
  }

  @Post('calendar/import')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file', { limits: ICAL_LIMIT }))
  importCalendar(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.sync.importFile(user.id, id, file?.buffer);
  }

  @Get('calendar/export')
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="calendrier-wayicar.ics"')
  exportCalendar(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.sync.exportFile(user.id, id);
  }

  @Get('calendar/feed')
  feed(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.sync.feed(user.id, id);
  }

  @Post('calendar/feed')
  openFeed(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.sync.openFeed(user.id, id);
  }

  @Delete('calendar/feed')
  @HttpCode(HttpStatus.NO_CONTENT)
  closeFeed(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.sync.closeFeed(user.id, id);
  }

  @Get('service-plans')
  listPlans(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.plans.list(user.id, id);
  }

  @Post('service-plans')
  createPlan(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: ServicePlanDto) {
    return this.plans.create(user.id, id, dto);
  }

  @Post('service-plans/:planId/done')
  @HttpCode(HttpStatus.OK)
  planDone(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @PlanId() planId: string,
    @Body() dto: ServiceDoneDto,
  ) {
    return this.plans.done(user.id, id, planId, dto);
  }

  @Delete('service-plans/:planId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removePlan(@CurrentUser() user: AuthUser, @Id() id: string, @PlanId() planId: string) {
    return this.plans.remove(user.id, id, planId);
  }

  @Put('maintenances/:maintenanceId/costs')
  setCosts(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @MaintenanceId() maintenanceId: string,
    @Body() dto: MaintenanceCostsDto,
  ) {
    return this.plans.setCosts(user.id, id, maintenanceId, dto);
  }

  @Post('maintenances/:maintenanceId/invoice')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseInterceptors(FileInterceptor('file', { limits: INVOICE_LIMIT }))
  setInvoice(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @MaintenanceId() maintenanceId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.plans.setInvoice(user.id, id, maintenanceId, file?.buffer);
  }

  @Get('maintenances/:maintenanceId/invoice')
  @Header('Cache-Control', 'no-store')
  async invoice(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @MaintenanceId() maintenanceId: string,
  ) {
    const { content, mime } = await this.plans.invoice(user.id, id, maintenanceId);
    return new StreamableFile(content, { type: mime });
  }
}

/** Codes promo du propriétaire (MFC-12E). */
@Controller('me/promo-codes')
@Roles(UserRole.Owner)
@Delegable(FleetPermission.Pricing)
export class PromoCodesController {
  constructor(private readonly codes: VehiclePromoCodesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.codes.list(user.id);
  }

  @Post()
  @Feature('features.promoCodes')
  create(@CurrentUser() user: AuthUser, @Body() dto: PromoCodeDto) {
    return this.codes.create(user.id, dto);
  }

  @Post(':id/disable')
  @HttpCode(HttpStatus.OK)
  disable(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.codes.disable(user.id, id);
  }
}

/** Abonnement iCal : le secret de l'adresse tient lieu d'accès. */
@Controller('calendars')
export class CalendarFeedController {
  constructor(private readonly sync: VehicleCalendarSyncService) {}

  @Get(':file')
  @Public()
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @Header('Cache-Control', 'private, max-age=900')
  calendar(@Param('file') file: string) {
    return this.sync.publicFeed(file.replace(/\.ics$/, ''));
  }
}
