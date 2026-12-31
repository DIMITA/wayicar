import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { SecurityEvent } from '../security-events/security-event.entity';
import { User } from '../users/entities/user.entity';
import {
  AdminAuditController,
  AdminDeskController,
  AdminStaffController,
} from './administration.controller';
import { AuditQueryService } from './audit-query.service';
import { AuditMiddleware, AuditTrail } from './audit-trail';
import { DataRetentionService } from './data-retention.service';
import { DirectoryService } from './directory.service';
import { AuditEvent } from './entities/audit.entity';
import { AlertRule, PlatformAlert } from './entities/platform-alert.entity';
import { RetentionRun } from './entities/retention-run.entity';
import { MetricsService } from './metrics.service';
import { PlatformAlertsService } from './platform-alerts.service';
import { PrioritiesService } from './priorities.service';
import { StaffService } from './staff.service';

/** Administration (MFC-13) : équipe, recherche, tableaux de bord, alertes et audit. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      AuditEvent,
      PlatformAlert,
      AlertRule,
      RetentionRun,
      SecurityEvent,
      User,
    ]),
    AuthModule,
  ],
  controllers: [AdminStaffController, AdminDeskController, AdminAuditController],
  providers: [
    AuditTrail,
    AuditMiddleware,
    AuditQueryService,
    DataRetentionService,
    DirectoryService,
    MetricsService,
    PlatformAlertsService,
    PrioritiesService,
    StaffService,
  ],
  exports: [MetricsService],
})
export class AdministrationModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(AuditMiddleware).forRoutes('admin/*path');
  }
}
