import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OtpModule } from '../otp/otp.module';
import { AccountDataService } from './account-data.service';
import { AccountStatusService } from './account-status.service';
import { AdminUsersController } from './admin-users.controller';
import { MeController } from './me.controller';
import { ProfileService } from './profile.service';
import { UsersCoreModule } from './users-core.module';

@Module({
  imports: [UsersCoreModule, AuthModule, OtpModule],
  controllers: [MeController, AdminUsersController],
  providers: [AccountDataService, ProfileService, AccountStatusService],
  exports: [AccountStatusService],
})
export class UsersModule {}
