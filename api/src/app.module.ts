import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { envValidationSchema } from './config/env.validation';
import { buildDataSourceOptions } from './database/data-source-options';
import { HealthController } from './health.controller';
import { MessagingModule } from './messaging/messaging.module';
import { AiModule } from './ai/ai.module';
import { ClockModule } from './common/clock/clock.module';
import { IdempotencyModule } from './common/idempotency/idempotency.module';
import { PeriodicTasksModule } from './common/jobs/periodic-tasks';
import { AdministrationCoreModule } from './modules/administration/administration-core.module';
import { AdministrationModule } from './modules/administration/administration.module';
import { AuthModule } from './modules/auth/auth.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { ComplianceModule } from './modules/compliance/compliance.module';
import { ContractsModule } from './modules/contracts/contracts.module';
import { DisputesModule } from './modules/disputes/disputes.module';
import { InspectionsModule } from './modules/inspections/inspections.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { FleetModule } from './modules/fleet/fleet.module';
import { TrackersModule } from './modules/trackers/trackers.module';
import { InsightsModule } from './modules/insights/insights.module';
import { KycModule } from './modules/kyc/kyc.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ConversationsModule } from './modules/messaging/conversations.module';
import { ReferralsModule } from './modules/referrals/referrals.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { SearchModule } from './modules/search/search.module';
import { SecurityEventsModule } from './modules/security-events/security-events.module';
import { UsersModule } from './modules/users/users.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AiDeskModule } from './modules/assistant/ai-desk.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { RealtimeModule } from './realtime/realtime.module';
import { SettingsModule } from './settings/settings.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        buildDataSourceOptions(config.getOrThrow('DATABASE_URL')),
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 120 }],
      skipIf: () => process.env.NODE_ENV === 'test',
    }),
    ClockModule,
    SettingsModule,
    AiModule,
    AiDeskModule,
    RealtimeModule,
    IdempotencyModule,
    PeriodicTasksModule,
    MessagingModule,
    StorageModule,
    SecurityEventsModule,
    NotificationsModule,
    AdministrationCoreModule,
    AuthModule,
    UsersModule,
    KycModule,
    VehiclesModule,
    SearchModule,
    BookingsModule,
    PaymentsModule,
    ComplianceModule,
    ConversationsModule,
    ReferralsModule,
    ContractsModule,
    InspectionsModule,
    ReviewsModule,
    DisputesModule,
    AssistantModule,
    InsightsModule,
    FleetModule,
    TrackersModule,
    CompaniesModule,
    AdministrationModule,
    ReportingModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
