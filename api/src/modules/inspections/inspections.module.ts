import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { AdminInspectionsController } from './admin-inspections.controller';
import { InspectionAdminService } from './inspection-admin.service';
import { InspectionQueryService } from './inspection-query.service';
import { InspectionsController } from './inspections.controller';
import { InspectionsCoreModule } from './inspections-core.module';
import { InspectionsService } from './inspections.service';
import { ReturnClaimService } from './return-claim.service';

/**
 * États des lieux (MFC-08) : routes des parties et du back-office. Pilote la remise et la
 * restitution (BookingHandoverService) et la caution (BookingDisputeService) de MFC-05.
 */
@Module({
  imports: [InspectionsCoreModule, BookingsModule],
  controllers: [InspectionsController, AdminInspectionsController],
  providers: [
    InspectionsService,
    ReturnClaimService,
    InspectionQueryService,
    InspectionAdminService,
  ],
})
export class InspectionsModule {}
