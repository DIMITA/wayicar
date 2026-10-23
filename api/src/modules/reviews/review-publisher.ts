import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThanOrEqual, MoreThanOrEqual, Not, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { reviewAnomalies } from './domain/anomalies';
import { ReviewStatus } from './domain/review-lifecycle';
import { Review } from './entities/review.entity';
import { ReputationService } from './reputation.service';
import { ReviewCases } from './review-cases';
import { ReviewJournal, SYSTEM } from './review-journal';
import { ReviewNotifier } from './review-notifier';

const HOUR_MS = 3_600_000;

/**
 * Publication des avis (MFC-10A §5) : les deux ensemble, ou celui qui attend à l'échéance. Chaque
 * publication passe la détection d'anomalies puis recalcule la réputation (MFC-10B §5).
 */
@Injectable()
export class ReviewPublisher {
  constructor(
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    private readonly reputation: ReputationService,
    private readonly cases: ReviewCases,
    private readonly journal: ReviewJournal,
    private readonly notifier: ReviewNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Publie les avis en attente ; ignore ceux qu'un autre appel a déjà publiés. */
  async publish(reviews: Review[], trigger: 'BOTH_SUBMITTED' | 'DEADLINE'): Promise<Review[]> {
    const now = this.clock.now();
    const published: Review[] = [];
    for (const review of reviews) {
      const claimed = await this.reviews.update(
        { id: review.id, status: ReviewStatus.Pending },
        { status: ReviewStatus.Published, publishedAt: now },
      );
      if (claimed.affected !== 1) continue;
      Object.assign(review, { status: ReviewStatus.Published, publishedAt: now });
      published.push(review);
      await this.journal.record({
        reviewId: review.id,
        type: 'PUBLISHED',
        actor: SYSTEM,
        details: { trigger },
      });
    }
    for (const review of published) {
      await this.detectAnomalies(review);
      await this.notifier.published(review);
      await this.reputation.afterReviewChange(review, 'REVIEW_PUBLISHED');
    }
    return published;
  }

  /** Avis en attente arrivés à échéance, d'une réservation ou de toutes (balayage). */
  async publishDue(bookingId?: string): Promise<number> {
    const due = await this.reviews.find({
      where: {
        status: ReviewStatus.Pending,
        deadline: LessThanOrEqual(this.clock.now()),
        ...(bookingId ? { bookingId } : {}),
      },
    });
    return (await this.publish(due, 'DEADLINE')).length;
  }

  private async detectAnomalies(review: Review): Promise<void> {
    const windowStart = new Date(
      this.clock.now().getTime() - this.settings.get('reviews.anomalyWindowHours') * HOUR_MS,
    );
    const extremeForSubjectInWindow = await this.reviews.countBy({
      subjectId: review.subjectId,
      authorRole: review.authorRole,
      status: In([ReviewStatus.Published, ReviewStatus.Flagged]),
      rating: In([1, 5]),
      publishedAt: MoreThanOrEqual(windowStart),
    });
    const authored = await this.reviews.find({
      select: { rating: true },
      where: { authorId: review.authorId, status: Not(ReviewStatus.Draft) },
    });
    const anomalies = reviewAnomalies(
      { rating: review.rating!, criteria: review.criteria },
      { extremeForSubjectInWindow, authorRatings: authored.map((row) => row.rating!) },
      {
        burstCount: this.settings.get('reviews.anomalyBurstCount'),
        inconsistencyGap: this.settings.get('reviews.anomalyInconsistencyGap'),
        authorMinReviews: this.settings.get('reviews.anomalyAuthorMinReviews'),
      },
    );
    if (!anomalies.length) return;
    await this.reviews.update({ id: review.id }, { anomalies });
    review.anomalies = anomalies;
    const { reviewCase } = await this.cases.openOrJoin(review, 'REVIEW', 'AUTO');
    await this.journal.record({
      reviewId: review.id,
      caseId: reviewCase.id,
      type: 'ANOMALY_DETECTED',
      actor: SYSTEM,
      details: { anomalies },
    });
  }
}
