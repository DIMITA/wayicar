import { Global, Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { FcmService } from './fcm.service';
import { WhatsappService } from './whatsapp.service';
import { SmsService } from './sms.service';

@Global()
@Module({
  providers: [NotificationsService, FcmService, WhatsappService, SmsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
