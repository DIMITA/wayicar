import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { ComplianceReviewService } from './compliance-review.service';
import { AdminComplianceController, MeComplianceController } from './compliance.controller';
import { ComplianceAlert, ComplianceAlertEvent } from './entities/compliance-alert.entity';

/** Alertes et décisions de conformité (MFC-06H). */
@Module({
  imports: [TypeOrmModule.forFeature([ComplianceAlert, ComplianceAlertEvent, User]), UsersModule],
  controllers: [MeComplianceController, AdminComplianceController],
  providers: [ComplianceReviewService],
})
export class ComplianceModule {}
