import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingPayment } from '../bookings/entities/booking-payment.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { BookingDisputes } from '../bookings/ports/booking-disputes.port';
import { Contract } from '../contracts/entities/contract.entity';
import { InspectionReport } from '../inspections/entities/inspection-report.entity';
import { Inspection } from '../inspections/entities/inspection.entity';
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { CoreBookingDisputes } from './core-booking-disputes';
import { DisputeJournal } from './dispute-journal';
import { DisputeNotifier } from './dispute-notifier';
import { DisputeStore } from './dispute.store';
import { DisputeEvent } from './entities/dispute-event.entity';
import { DisputeEvidence } from './entities/dispute-evidence.entity';
import { DisputeMessage } from './entities/dispute-message.entity';
import { Dispute } from './entities/dispute.entity';

/**
 * Cœur des litiges (MFC-11), importé par la réservation : port BookingDisputes (ouverture du
 * dossier dans la transaction de la réservation, exécution des décisions, échéances). Les routes
 * sont dans DisputesModule.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Dispute,
      DisputeEvidence,
      DisputeMessage,
      DisputeEvent,
      Booking,
      BookingPayment,
      Vehicle,
      User,
      Contract,
      Inspection,
      InspectionReport,
    ]),
  ],
  providers: [
    DisputeJournal,
    DisputeStore,
    DisputeNotifier,
    CoreBookingDisputes,
    { provide: BookingDisputes, useExisting: CoreBookingDisputes },
  ],
  exports: [
    TypeOrmModule,
    BookingDisputes,
    CoreBookingDisputes,
    DisputeJournal,
    DisputeStore,
    DisputeNotifier,
  ],
})
export class DisputesCoreModule {}
