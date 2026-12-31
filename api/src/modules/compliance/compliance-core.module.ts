import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { ComplianceScreening } from './compliance-screening.service';
import { ComplianceAlert, ComplianceAlertEvent } from './entities/compliance-alert.entity';
import { RiskFactsService } from './risk-facts.service';
import { NoSanctionsScreening, SanctionsScreening } from './sanctions-screening';

/** Contrôle avant paiement (MFC-06H), importé par le socle du paiement. */
@Module({
  imports: [TypeOrmModule.forFeature([ComplianceAlert, ComplianceAlertEvent, User])],
  providers: [
    ComplianceScreening,
    RiskFactsService,
    { provide: SanctionsScreening, useClass: NoSanctionsScreening },
  ],
  exports: [ComplianceScreening],
})
export class ComplianceCoreModule {}
