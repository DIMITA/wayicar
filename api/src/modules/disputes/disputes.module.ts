import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsModule } from '../bookings/bookings.module';
import { AdminDisputesController } from './admin-disputes.controller';
import { DisputeEvidenceService } from './dispute-evidence.service';
import { DisputeInstructionService } from './dispute-instruction.service';
import { DisputeQueryService } from './dispute-query.service';
import { DisputesController } from './disputes.controller';
import { DisputesCoreModule } from './disputes-core.module';
import { InsurerClaim } from './entities/insurer-claim.entity';
import { InsurerClaimsController } from './insurer-claims.controller';
import { InsurerClaimsService } from './insurer-claims.service';
import { DisputesService } from './disputes.service';

/**
 * Litiges (MFC-11) : routes des parties et back-office. Le cœur (dossier, port de la
 * réservation, échéances) est partagé avec la réservation par DisputesCoreModule ; la décision est
 * appliquée par BookingDisputeService.
 */
@Module({
  imports: [TypeOrmModule.forFeature([InsurerClaim]), DisputesCoreModule, BookingsModule],
  controllers: [DisputesController, AdminDisputesController, InsurerClaimsController],
  providers: [
    DisputesService,
    DisputeInstructionService,
    DisputeEvidenceService,
    DisputeQueryService,
    InsurerClaimsService,
  ],
  exports: [DisputeQueryService],
})
export class DisputesModule {}
