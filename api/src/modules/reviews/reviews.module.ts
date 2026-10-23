import { Module } from '@nestjs/common';
import {
  AdminReputationController,
  AdminReviewCasesController,
  AdminReviewsController,
} from './admin-reviews.controller';
import { ReviewModerationService } from './review-moderation.service';
import { ReviewQueryService } from './review-query.service';
import { PublicReviewsController, ReviewsController } from './reviews.controller';
import { ReviewsCoreModule } from './reviews-core.module';
import { ReviewsService } from './reviews.service';

/**
 * Avis et réputation (MFC-10) : routes des parties, profils publics et back-office. Le cœur
 * (publication, calcul de réputation, dossiers) est partagé avec la réservation par
 * ReviewsCoreModule (port BookingReviews).
 */
@Module({
  imports: [ReviewsCoreModule],
  controllers: [
    ReviewsController,
    PublicReviewsController,
    AdminReviewsController,
    AdminReviewCasesController,
    AdminReputationController,
  ],
  providers: [ReviewsService, ReviewModerationService, ReviewQueryService],
})
export class ReviewsModule {}
