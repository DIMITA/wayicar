import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../common/cloudinary/cloudinary.module';
import { VehiclesController } from './vehicles.controller';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';
import { VehiclesService } from './vehicles.service';
import { PhotosService } from './photos.service';
import { AvailabilityService } from './availability.service';

@Module({
  imports: [CloudinaryModule],
  controllers: [VehiclesController],
  providers: [VehiclePhotoUploadSignatureService, VehiclesService, PhotosService, AvailabilityService],
  exports: [VehiclesService],
})
export class VehiclesModule {}
