import { Module } from '@nestjs/common';
import { KycController } from './kyc.controller';
import { KycAdminController } from './kyc.admin.controller';
import { KycService } from './kyc.service';
import { CloudinaryModule } from '../common/cloudinary/cloudinary.module';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';

@Module({
  imports: [CloudinaryModule],
  controllers: [KycController, KycAdminController],
  providers: [KycService, AdminAuthGuard],
  exports: [KycService],
})
export class KycModule {}
