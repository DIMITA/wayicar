import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingInspections } from '../bookings/ports/booking-inspections.port';
import { Booking } from '../bookings/entities/booking.entity';
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { CoreBookingInspections } from './core-booking-inspections';
import { InspectionDamage } from './entities/inspection-damage.entity';
import { InspectionEvent } from './entities/inspection-event.entity';
import { InspectionMedia } from './entities/inspection-media.entity';
import { InspectionReport } from './entities/inspection-report.entity';
import { Inspection } from './entities/inspection.entity';
import { InspectionJournal } from './inspection-journal';
import { InspectionNotifier } from './inspection-notifier';
import { InspectionStore } from './inspection.store';
import { ReturnClaimExpiry } from './return-claim-expiry';

/**
 * Cœur des états des lieux (MFC-08), importé par la réservation : port BookingInspections.
 * Les routes et l'orchestration de la remise sont dans InspectionsModule.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Inspection,
      InspectionMedia,
      InspectionDamage,
      InspectionReport,
      InspectionEvent,
      Booking,
      Vehicle,
      User,
    ]),
  ],
  providers: [
    InspectionStore,
    InspectionJournal,
    InspectionNotifier,
    ReturnClaimExpiry,
    { provide: BookingInspections, useClass: CoreBookingInspections },
  ],
  exports: [
    TypeOrmModule,
    BookingInspections,
    InspectionStore,
    InspectionJournal,
    InspectionNotifier,
    ReturnClaimExpiry,
  ],
})
export class InspectionsCoreModule {}
