import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import type { Booking } from '../bookings/entities/booking.entity';
import { BookingReviews, ReviewSweep } from '../bookings/ports/booking-reviews.port';
import { isClosed, reviewDeadline, ReviewerRole, subjectOf } from './domain/review-eligibility';
import { ReviewStatus } from './domain/review-lifecycle';
import { Review } from './entities/review.entity';
import { ReputationService } from './reputation.service';
import { ReviewCases } from './review-cases';
import { ReviewJournal, SYSTEM } from './review-journal';
import { ReviewNotifier } from './review-notifier';
import { ReviewPublisher } from './review-publisher';

const HOUR_MS = 3_600_000;

/** Port BookingReviews : invitation à la restitution et balayage (MFC-10A §3, WF-27, WF-28). */
@Injectable()
export class CoreBookingReviews extends BookingReviews {
  constructor(
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    private readonly publisher: ReviewPublisher,
    private readonly cases: ReviewCases,
    private readonly reputation: ReputationService,
    private readonly journal: ReviewJournal,
    private readonly notifier: ReviewNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {
    super();
  }

  async opened(booking: Booking): Promise<void> {
    if (!isClosed(booking)) return;
    for (const review of await this.ensureDrafts(booking)) {
      if (review.invitedAt) continue;
      await this.reviews.update({ id: review.id }, { invitedAt: this.clock.now() });
      await this.journal.record({ reviewId: review.id, type: 'INVITED', actor: SYSTEM });
      await this.notifier.invited(review);
    }
  }

  /** Les deux brouillons d'une location clôturée, créés une seule fois. */
  async ensureDrafts(booking: Booking): Promise<Review[]> {
    const deadline = reviewDeadline(booking.checkedOutAt!, this.settings.get('reviews.windowDays'));
    await this.reviews
      .createQueryBuilder()
      .insert()
      .values(
        [ReviewerRole.Renter, ReviewerRole.Owner].map((role) => ({
          bookingId: booking.id,
          vehicleId: booking.vehicleId,
          authorId: role === ReviewerRole.Renter ? booking.renterId : booking.ownerId,
          authorRole: role,
          subjectId: subjectOf(booking, role),
          status: ReviewStatus.Draft,
          deadline,
        })),
      )
      .orIgnore()
      .execute();
    return this.reviews.find({ where: { bookingId: booking.id }, order: { authorRole: 'ASC' } });
  }

  async sweep(): Promise<ReviewSweep> {
    return {
      published: await this.publisher.publishDue(),
      reminded: await this.remind(),
      closedCases: await this.cases.closeDue(),
      recomputed: await this.reputation.recomputeStale(),
    };
  }

  /** Rappel à qui n'a pas encore envoyé son avis, avant la fin du délai. */
  private async remind(): Promise<number> {
    const now = this.clock.now();
    const before = new Date(
      now.getTime() + this.settings.get('reviews.reminderBeforeHours') * HOUR_MS,
    );
    const due = await this.reviews.findBy({
      status: ReviewStatus.Draft,
      remindedAt: IsNull(),
      deadline: LessThanOrEqual(before),
    });
    let reminded = 0;
    for (const review of due.filter((item) => item.deadline > now)) {
      const claimed = await this.reviews.update(
        { id: review.id, remindedAt: IsNull(), deadline: MoreThan(now) },
        { remindedAt: now },
      );
      if (claimed.affected !== 1) continue;
      reminded += 1;
      await this.journal.record({ reviewId: review.id, type: 'REMINDED', actor: SYSTEM });
      await this.notifier.reminded(review);
    }
    return reminded;
  }
}
