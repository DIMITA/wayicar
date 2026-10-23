import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../modules/users/entities/user.entity';
import { AdminCampaignsController } from './admin-campaigns.controller';
import { AdminNotificationsController } from './admin-notifications.controller';
import { BullNotificationScheduler } from './bull-notification-scheduler';
import { CampaignsService } from './campaigns.service';
import { InboxNotification } from './entities/inbox-notification.entity';
import { NotificationCampaign } from './entities/notification-campaign.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { NotificationEvent } from './entities/notification-event.entity';
import { NotificationPreferenceChange } from './entities/notification-preference-change.entity';
import { NotificationPreference } from './entities/notification-preference.entity';
import { NotificationTemplateVersion } from './entities/notification-template-version.entity';
import { PushDevice } from './entities/push-device.entity';
import { InboxService } from './inbox.service';
import { NotificationAdminService } from './notification-admin.service';
import { NotificationDeliverer } from './notification-deliverer';
import { NotificationEngine } from './notification-engine';
import { NotificationJobRunner, NotificationWorker } from './notification-jobs';
import { NotificationJournal } from './notification-journal';
import { NotificationReceiptsService } from './notification-receipts.service';
import { NotificationService } from './notification.service';
import { NotificationsController } from './notifications.controller';
import { NotificationWebhooksController } from './notification-webhooks.controller';
import { NotificationScheduler } from './ports/notification-scheduler';
import { NotificationPreferencesService } from './preferences.service';
import { PushDevicesService } from './push-devices.service';
import { TemplateCatalogService } from './template-catalog.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      InboxNotification,
      NotificationDelivery,
      NotificationEvent,
      NotificationPreference,
      NotificationPreferenceChange,
      PushDevice,
      NotificationTemplateVersion,
      NotificationCampaign,
    ]),
  ],
  controllers: [
    NotificationsController,
    AdminNotificationsController,
    AdminCampaignsController,
    NotificationWebhooksController,
  ],
  providers: [
    NotificationJournal,
    NotificationPreferencesService,
    PushDevicesService,
    TemplateCatalogService,
    NotificationEngine,
    { provide: NotificationService, useExisting: NotificationEngine },
    NotificationDeliverer,
    InboxService,
    NotificationAdminService,
    NotificationReceiptsService,
    CampaignsService,
    NotificationJobRunner,
    NotificationWorker,
    { provide: NotificationScheduler, useClass: BullNotificationScheduler },
  ],
  exports: [NotificationService, NotificationPreferencesService],
})
export class NotificationsModule {}
