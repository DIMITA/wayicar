import { Module } from '@nestjs/common';
import { KycController } from './kyc.controller';
import { KycAdminController } from './kyc.admin.controller';
import { KycService } from './kyc.service';
import { CloudinaryService } from './cloudinary.service';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';

@Module({
  controllers: [KycController, KycAdminController],
  providers: [KycService, CloudinaryService, AdminAuthGuard],
  exports: [KycService, CloudinaryService],
})
export class KycModule {}
