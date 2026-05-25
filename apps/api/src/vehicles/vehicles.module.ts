import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../common/cloudinary/cloudinary.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { VehiclesController } from './vehicles.controller';
import { VehiclesAdminController } from './vehicles.admin.controller';
import { VehiclesPublicController } from './vehicles.public.controller';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';
import { VehiclesService } from './vehicles.service';
import { PhotosService } from './photos.service';
import { AvailabilityService } from './availability.service';

@Module({
  imports: [CloudinaryModule, NotificationsModule],
  controllers: [VehiclesController, VehiclesAdminController, VehiclesPublicController],
  providers: [VehiclePhotoUploadSignatureService, VehiclesService, PhotosService, AvailabilityService],
  exports: [VehiclesService],
})
export class VehiclesModule {}
