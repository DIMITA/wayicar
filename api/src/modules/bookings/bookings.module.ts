import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { KycModule } from '../kyc/kyc.module';
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { AdminBookingsController } from './admin-bookings.controller';
import { BookingCancellationService } from './booking-cancellation.service';
import { BookingChangesService } from './booking-changes.service';
import { BookingCreationService } from './booking-creation.service';
import { BookingDecisionService } from './booking-decision.service';
import { BookingDisputeService } from './booking-dispute.service';
import { BookingExpiry } from './booking-expiry';
import { BookingHandoverService } from './booking-handover.service';
import { BookingJobRunner, BookingWorker } from './booking-jobs';
import { BookingLedger } from './booking-ledger';
import { BookingNotifier } from './booking-notifier';
import { BookingPaymentEvents } from './booking-payment-events.service';
import { BookingQueryService } from './booking-query.service';
import { BookingTimers } from './booking-timers';
import { BookingStore } from './booking.store';
import { BookingsController } from './bookings.controller';
import { BullBookingScheduler } from './bull-booking-scheduler';
import { BookingChange } from './entities/booking-change.entity';
import { BookingEvent } from './entities/booking-event.entity';
import { BookingPayment } from './entities/booking-payment.entity';
import { Booking } from './entities/booking.entity';
import { MeBookingsController } from './me-bookings.controller';
import { BookingContracts, TermsAcceptanceContracts } from './ports/booking-contracts.port';
import { BookingDisputes, SupportHandledDisputes } from './ports/booking-disputes.port';
import { BookingInspections, ReadingsOnlyInspections } from './ports/booking-inspections.port';
import { BookingPayments, FakeBookingPayments } from './ports/booking-payments.port';
import { BookingScheduler } from './ports/booking-scheduler';

/**
 * Réservation (MFC-05). Ports vers les modules suivants, avec une implémentation par défaut à
 * remplacer : paiements (MFC-06, simulés tant que PAYMENTS_PROVIDER=fake), contrats (MFC-07),
 * états des lieux (MFC-08), litiges (MFC-11).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Booking, BookingEvent, BookingChange, BookingPayment, Vehicle, User]),
    VehiclesModule,
    KycModule,
  ],
  controllers: [BookingsController, MeBookingsController, AdminBookingsController],
  providers: [
    BookingStore,
    BookingLedger,
    BookingNotifier,
    BookingExpiry,
    BookingTimers,
    BookingCreationService,
    BookingDecisionService,
    BookingChangesService,
    BookingPaymentEvents,
    BookingCancellationService,
    BookingDisputeService,
    BookingHandoverService,
    BookingQueryService,
    BookingJobRunner,
    BookingWorker,
    { provide: BookingScheduler, useClass: BullBookingScheduler },
    { provide: BookingPayments, useClass: FakeBookingPayments },
    { provide: BookingContracts, useClass: TermsAcceptanceContracts },
    { provide: BookingInspections, useClass: ReadingsOnlyInspections },
    { provide: BookingDisputes, useClass: SupportHandledDisputes },
  ],
  exports: [BookingPaymentEvents, BookingDisputeService],
})
export class BookingsModule {}
