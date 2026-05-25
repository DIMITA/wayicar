import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../common/cloudinary/cloudinary.module';
import { VehiclesController } from './vehicles.controller';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';
import { VehiclesService } from './vehicles.service';
import { PhotosService } from './photos.service';

@Module({
  imports: [CloudinaryModule],
  controllers: [VehiclesController],
  providers: [VehiclePhotoUploadSignatureService, VehiclesService, PhotosService],
  exports: [VehiclesService],
})
export class VehiclesModule {}
