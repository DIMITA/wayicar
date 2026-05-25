import {
  Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { eq } from 'drizzle-orm';
import { db, users } from '@carpool/db';
import { KycApprovedGuard } from '../common/guards/kyc-approved.guard';
import { SignVehiclePhotoUploadDto } from './dto/sign-vehicle-photo-upload.dto';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { AddPhotoDto } from './dto/add-photo.dto';
import { SetAvailabilityDto } from './dto/set-availability.dto';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';
import { VehiclesService } from './vehicles.service';
import { PhotosService } from './photos.service';
import { AvailabilityService } from './availability.service';
import { NotificationsService } from '../notifications/notifications.service';

@Controller()
@UseGuards(AuthGuard('jwt'))
export class VehiclesController {
  constructor(
    private readonly uploadSignature: VehiclePhotoUploadSignatureService,
    private readonly vehicles: VehiclesService,
    private readonly photos: PhotosService,
    private readonly availability: AvailabilityService,
    private readonly notif: NotificationsService,
  ) {}

  @Post('users/me/vehicle-photo/upload-signature')
  @Throttle({ short: { limit: 20, ttl: 60 * 60 * 1000 } })
  signPhotoUpload(@Req() req: any, @Body() dto: SignVehiclePhotoUploadDto) {
    return this.uploadSignature.sign(req.user.userId, dto.publicId);
  }

  @Post('vehicles')
  @UseGuards(KycApprovedGuard)
  @Throttle({ short: { limit: 5, ttl: 60 * 60 * 1000 } })
  async create(@Req() req: any, @Body() dto: CreateVehicleDto) {
    const { photos, ...fields } = dto;
    const v = await this.vehicles.createWithPhotos(req.user.userId, fields as any, photos);

    const summary = `${v.year} ${v.make} ${v.model}`;
    const [host] = await db.select().from(users).where(eq(users.id, req.user.userId)).limit(1);
    const hostName = `${host?.firstName ?? ''} ${host?.lastName ?? ''}`.trim() || host?.phone || 'host';
    await this.notif.dispatch({ type: 'vehicle_submitted_agent', vehicleSummary: summary, hostName, vehicleId: v.id });

    return v;
  }

  @Patch('vehicles/:id')
  @UseGuards(KycApprovedGuard)
  update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateVehicleDto) {
    return this.vehicles.updateScalar(id, req.user.userId, dto as any);
  }

  @Get('users/me/vehicles')
  list(@Req() req: any) {
    return this.vehicles.findByHost(req.user.userId);
  }

  @Post('vehicles/:id/photos')
  @UseGuards(KycApprovedGuard)
  async addPhoto(@Req() req: any, @Param('id') id: string, @Body() dto: AddPhotoDto) {
    await this.vehicles.assertOwner(id, req.user.userId);
    return this.photos.addPhoto(id, req.user.userId, dto);
  }

  @Delete('vehicles/:id/photos/:photoId')
  @UseGuards(KycApprovedGuard)
  async deletePhoto(@Req() req: any, @Param('id') id: string, @Param('photoId') photoId: string) {
    await this.vehicles.assertOwner(id, req.user.userId);
    await this.photos.deletePhoto(id, req.user.userId, photoId);
    return { ok: true };
  }

  @Get('vehicles/:id/availability')
  listAvailability(@Param('id') id: string, @Query('from') from: string, @Query('to') to: string) {
    return this.availability.listBlockedRange(id, from, to);
  }

  @Patch('vehicles/:id/availability')
  @UseGuards(KycApprovedGuard)
  async setAvailability(@Req() req: any, @Param('id') id: string, @Body() dto: SetAvailabilityDto) {
    await this.vehicles.assertOwner(id, req.user.userId);
    await this.availability.setBlocked(id, dto.blocked);
    return { ok: true };
  }
}
