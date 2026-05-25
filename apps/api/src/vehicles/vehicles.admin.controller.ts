import { BadRequestException, Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { RejectVehicleDto } from './dto/reject-vehicle.dto';
import { VehiclesService } from './vehicles.service';
import { NotificationsService } from '../notifications/notifications.service';
import { db, users } from '@carpool/db';
import { eq } from 'drizzle-orm';

@Controller('admin/vehicles')
@UseGuards(AdminAuthGuard)
export class VehiclesAdminController {
  constructor(
    private readonly vehicles: VehiclesService,
    private readonly notif: NotificationsService,
  ) {}

  private requireAdminId(req: any): string {
    const id = req.adminUser?.id;
    if (!id) throw new BadRequestException('admin_id_required');
    return id;
  }

  @Get()
  list(
    @Query('status') status: 'pending' | 'approved' | 'rejected' = 'pending',
    @Query('page') page: string = '1',
    @Query('pageSize') pageSize: string = '25',
  ) {
    return this.vehicles.adminList(status, Number(page), Number(pageSize));
  }

  @Get(':id')
  detail(@Req() req: any, @Param('id') id: string) {
    const adminId = this.requireAdminId(req);
    return this.vehicles.adminGetDetail(id, adminId);
  }

  @Patch(':id/approve')
  async approve(@Req() req: any, @Param('id') id: string) {
    const adminId = this.requireAdminId(req);
    const v = await this.vehicles.approve(id, adminId);
    const summary = `${v.year} ${v.make} ${v.model}`;
    const [host] = await db.select().from(users).where(eq(users.id, v.hostUserId)).limit(1);
    await this.notif.dispatch({
      type: 'vehicle_approved',
      vehicleSummary: summary,
      userId: v.hostUserId,
      locale: ((host?.locale as 'fr' | 'en') ?? 'fr'),
    });
    return v;
  }

  @Patch(':id/reject')
  async reject(@Req() req: any, @Param('id') id: string, @Body() dto: RejectVehicleDto) {
    const adminId = this.requireAdminId(req);
    const v = await this.vehicles.reject(id, adminId, dto.reason);
    const summary = `${v.year} ${v.make} ${v.model}`;
    const [host] = await db.select().from(users).where(eq(users.id, v.hostUserId)).limit(1);
    await this.notif.dispatch({
      type: 'vehicle_rejected',
      vehicleSummary: summary,
      reason: dto.reason,
      userId: v.hostUserId,
      locale: ((host?.locale as 'fr' | 'en') ?? 'fr'),
    });
    return v;
  }
}
