import { Module } from '@nestjs/common';
import { KycController } from './kyc.controller';
import { KycService } from './kyc.service';
import { CloudinaryService } from './cloudinary.service';

@Module({
  controllers: [KycController],
  providers: [KycService, CloudinaryService],
  exports: [KycService, CloudinaryService],
})
export class KycModule {}
