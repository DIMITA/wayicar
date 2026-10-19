import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActiveEngagementChecker, NoEngagementChecker } from './active-engagement.checker';
import { UserPreferences } from './entities/user-preferences.entity';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserPreferences])],
  providers: [UsersService, { provide: ActiveEngagementChecker, useClass: NoEngagementChecker }],
  exports: [UsersService, ActiveEngagementChecker],
})
export class UsersCoreModule {}
