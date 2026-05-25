import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../common/cloudinary/cloudinary.module';
import { VehiclesController } from './vehicles.controller';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';
import { VehiclesService } from './vehicles.service';

@Module({
  imports: [CloudinaryModule],
  controllers: [VehiclesController],
  providers: [VehiclePhotoUploadSignatureService, VehiclesService],
  exports: [VehiclesService],
})
export class VehiclesModule {}
