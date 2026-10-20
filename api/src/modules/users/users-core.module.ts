import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsCoreModule } from '../bookings/bookings-core.module';
import { UserPreferences } from './entities/user-preferences.entity';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserPreferences]), BookingsCoreModule],
  providers: [UsersService],
  exports: [UsersService, BookingsCoreModule],
})
export class UsersCoreModule {}
