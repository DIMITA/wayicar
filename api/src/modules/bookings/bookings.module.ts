import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompanyBookings } from '../companies/company-bookings';
import { ContractsCoreModule } from '../contracts/contracts-core.module';
import { DisputesCoreModule } from '../disputes/disputes-core.module';
import { InspectionsCoreModule } from '../inspections/inspections-core.module';
import { KycModule } from '../kyc/kyc.module';
import { PaymentsCoreModule } from '../payments/payments-core.module';
import { ReviewsCoreModule } from '../reviews/reviews-core.module';
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { AdminBookingsController } from './admin-bookings.controller';
import { BookingCancellationService } from './booking-cancellation.service';
import { BookingChangesService } from './booking-changes.service';
import { BookingCreationService } from './booking-creation.service';
import { BookingDecisionService } from './booking-decision.service';
import { BookingDeliveryService } from './booking-delivery.service';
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
import { BookingScheduler } from './ports/booking-scheduler';

/**
 * Réservation (MFC-05). Paiements : port BookingPayments implémenté par MFC-06 (PaymentsCoreModule).
 * Contrats : port BookingContracts implémenté par MFC-07 (ContractsCoreModule). États des lieux :
 * port BookingInspections implémenté par MFC-08 (InspectionsCoreModule). Avis : port BookingReviews
 * implémenté par MFC-10 (ReviewsCoreModule). Litiges : port BookingDisputes implémenté par
 * MFC-11 (DisputesCoreModule).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Booking, BookingEvent, BookingChange, BookingPayment, Vehicle, User]),
    VehiclesModule,
    KycModule,
    PaymentsCoreModule,
    ContractsCoreModule,
    InspectionsCoreModule,
    ReviewsCoreModule,
    DisputesCoreModule,
  ],
  controllers: [BookingsController, MeBookingsController, AdminBookingsController],
  providers: [
    BookingStore,
    CompanyBookings,
    BookingLedger,
    BookingNotifier,
    BookingExpiry,
    BookingTimers,
    BookingCreationService,
    BookingDecisionService,
    BookingChangesService,
    BookingPaymentEvents,
    BookingCancellationService,
    BookingDeliveryService,
    BookingDisputeService,
    BookingHandoverService,
    BookingQueryService,
    BookingJobRunner,
    BookingWorker,
    { provide: BookingScheduler, useClass: BullBookingScheduler },
  ],
  exports: [
    BookingJobRunner,
    BookingPaymentEvents,
    BookingDisputeService,
    BookingHandoverService,
    BookingLedger,
    BookingStore,
  ],
})
export class BookingsModule {}
