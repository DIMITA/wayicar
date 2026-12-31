import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingEvent } from '../bookings/entities/booking-event.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { UserPreferences } from '../users/entities/user-preferences.entity';
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { ConversationAccess } from './conversation-access';
import { ConversationAssistant } from './conversation-assistant.service';
import { ConversationPresence } from './conversation-presence';
import { ConversationsService } from './conversations.service';
import {
  BookingMessage,
  ConversationSettings,
  MessageReport,
  MessageTranslation,
  MessagingPreferences,
  UserBlock,
} from './entities/messaging.entity';
import { MessageModerationService } from './message-moderation.service';
import { MessagesService } from './messages.service';
import { AdminMessagingController, MessagingController } from './messaging.controller';

/** Messagerie d'une réservation (WF-16, cahier §9, MFC-12K). */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BookingMessage,
      ConversationSettings,
      MessageReport,
      MessageTranslation,
      MessagingPreferences,
      UserPreferences,
      UserBlock,
      Booking,
      BookingEvent,
      User,
      Vehicle,
    ]),
    VehiclesModule,
  ],
  controllers: [MessagingController, AdminMessagingController],
  providers: [
    ConversationAccess,
    ConversationAssistant,
    ConversationPresence,
    ConversationsService,
    MessagesService,
    MessageModerationService,
  ],
})
export class ConversationsModule {}
