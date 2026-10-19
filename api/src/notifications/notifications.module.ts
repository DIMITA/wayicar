import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../modules/users/entities/user.entity';
import { DirectNotificationService, NotificationService } from './notification.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [{ provide: NotificationService, useClass: DirectNotificationService }],
  exports: [NotificationService],
})
export class NotificationsModule {}
