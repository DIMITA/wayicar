import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking } from '../bookings/entities/booking.entity';
import { BookingReviews } from '../bookings/ports/booking-reviews.port';
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { CoreBookingReviews } from './core-booking-reviews';
import { Reputation, ReputationSnapshot } from './entities/reputation.entity';
import { ReviewCase } from './entities/review-case.entity';
import { ReviewEvent } from './entities/review-event.entity';
import { ReviewReport } from './entities/review-report.entity';
import { ReviewSanction } from './entities/review-sanction.entity';
import { Review } from './entities/review.entity';
import { ReputationService } from './reputation.service';
import { ReviewContentCheck } from './review-content-check';
import { ReviewCases } from './review-cases';
import { ReviewJournal } from './review-journal';
import { ReviewNotifier } from './review-notifier';
import { ReviewPublisher } from './review-publisher';
import { ReviewSanctions } from './review-sanctions';

/**
 * Cœur des avis (MFC-10), importé par la réservation : port BookingReviews. Les routes sont dans
 * ReviewsModule.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Review,
      ReviewCase,
      ReviewReport,
      ReviewEvent,
      ReviewSanction,
      Reputation,
      ReputationSnapshot,
      Booking,
      Vehicle,
      User,
    ]),
  ],
  providers: [
    ReviewJournal,
    ReviewNotifier,
    ReputationService,
    ReviewCases,
    ReviewPublisher,
    ReviewContentCheck,
    ReviewSanctions,
    CoreBookingReviews,
    { provide: BookingReviews, useExisting: CoreBookingReviews },
  ],
  exports: [
    TypeOrmModule,
    BookingReviews,
    CoreBookingReviews,
    ReviewJournal,
    ReviewNotifier,
    ReputationService,
    ReviewCases,
    ReviewPublisher,
    ReviewSanctions,
  ],
})
export class ReviewsCoreModule {}
