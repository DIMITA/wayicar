import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { Booking } from '../bookings/entities/booking.entity';
import { UserRole } from '../users/entities/user.entity';
import {
  assertDraft,
  assertResponseText,
  assertSubmittable,
  ContentLimits,
  ReviewInput,
} from './domain/review-content';
import { assertCanReview, isClosed, ReviewerRole } from './domain/review-eligibility';
import {
  assertCanRespond,
  assertEditable,
  assertResponseEditable,
  isVisible,
  onSubmit,
  ReviewStatus,
} from './domain/review-lifecycle';
import { CoreBookingReviews } from './core-booking-reviews';
import { Review } from './entities/review.entity';
import { ReputationService } from './reputation.service';
import { ReviewJournal, Actor } from './review-journal';
import { ReviewNotifier } from './review-notifier';
import { ReviewPublisher } from './review-publisher';
import { ReviewSanctions } from './review-sanctions';
import {
  alreadySubmitted,
  applyReviewRule,
  bookingNotFound,
  noResponse,
  responseForbidden,
  reviewNotFound,
  underModeration,
} from './reviews.errors';

export interface PartyContext {
  booking: Booking;
  role: ReviewerRole;
  actor: Actor;
}

/**
 * Avis d'une partie (MFC-10A) et réponse de la personne notée (MFC-10C). Les contrôles d'éligibilité
 * et de contenu sont ceux du domaine ; ce service ordonne les écritures, le journal et la
 * publication.
 */
@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    private readonly core: CoreBookingReviews,
    private readonly publisher: ReviewPublisher,
    private readonly reputation: ReputationService,
    private readonly sanctions: ReviewSanctions,
    private readonly journal: ReviewJournal,
    private readonly notifier: ReviewNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Partie de la location, dans le délai : l'avis s'écrit. Les brouillons manquants sont créés. */
  async partyOf(user: AuthUser, bookingId: string, client: ClientContext): Promise<PartyContext> {
    const booking = await this.bookings.findOneBy({ id: bookingId });
    if (!booking || (booking.renterId !== user.id && booking.ownerId !== user.id)) {
      throw bookingNotFound();
    }
    const role = applyReviewRule(() =>
      assertCanReview({
        booking,
        userId: user.id,
        now: this.clock.now(),
        windowDays: this.settings.get('reviews.windowDays'),
      }),
    );
    return { booking, role, actor: { id: user.id, role, client } };
  }

  /** Les avis d'une réservation vus par l'une des parties ; celui de l'autre reste masqué avant publication. */
  async ofBooking(user: AuthUser, bookingId: string) {
    const booking = await this.bookings.findOneBy({ id: bookingId });
    const staff = user.roles.some((role) => role === UserRole.Admin || role === UserRole.Support);
    if (!booking || (!staff && booking.renterId !== user.id && booking.ownerId !== user.id)) {
      throw bookingNotFound();
    }
    await this.publisher.publishDue(booking.id);
    const reviews = isClosed(booking)
      ? await this.core.ensureDrafts(booking)
      : await this.reviews.find({ where: { bookingId: booking.id } });
    return { booking, reviews };
  }

  async saveDraft(ctx: PartyContext, input: ReviewInput): Promise<Review> {
    const review = await this.mine(ctx);
    if (review.status !== ReviewStatus.Draft) throw alreadySubmitted();
    const draft = applyReviewRule(() => assertDraft(ctx.role, input, this.limits()));
    Object.assign(review, draft);
    await this.reviews.save(review);
    return review;
  }

  /** Envoi (MFC-10A §5) : masqué jusqu'à l'avis de l'autre partie ou à l'échéance. */
  async submit(ctx: PartyContext, input: ReviewInput): Promise<Review> {
    await this.sanctions.assertNotBanned(ctx.actor.id!);
    const review = await this.mine(ctx);
    if (review.status !== ReviewStatus.Draft) throw alreadySubmitted();
    const content = applyReviewRule(() => assertSubmittable(ctx.role, input, this.limits()));
    const other = await this.reviews.findOneBy({
      bookingId: ctx.booking.id,
      authorRole: otherRole(ctx.role),
    });
    const outcome = onSubmit(other?.status ?? null);
    const claimed = await this.reviews.update(
      { id: review.id, status: ReviewStatus.Draft },
      { ...content, status: ReviewStatus.Pending, submittedAt: this.clock.now() },
    );
    if (claimed.affected !== 1) throw alreadySubmitted();
    Object.assign(review, content, { status: ReviewStatus.Pending, submittedAt: this.clock.now() });
    await this.journal.record({
      reviewId: review.id,
      type: 'SUBMITTED',
      actor: ctx.actor,
      details: { rating: content.rating },
    });
    if (outcome.publishBoth && other)
      await this.publisher.publish([other, review], 'BOTH_SUBMITTED');
    return (await this.reviews.findOneBy({ id: review.id }))!;
  }

  /** Une modification dans le délai (RG-REV-03) ; la version précédente reste au journal. */
  async edit(user: AuthUser, reviewId: string, input: ReviewInput, client: ClientContext) {
    const review = await this.authored(reviewId, user.id);
    const actor: Actor = { id: user.id, role: review.authorRole, client };
    applyReviewRule(() =>
      assertEditable(review, this.clock.now(), {
        editWindowHours: this.settings.get('reviews.editWindowHours'),
        maxEdits: this.settings.get('reviews.maxEdits'),
      }),
    );
    const content = applyReviewRule(() =>
      assertSubmittable(review.authorRole, mergeInput(review, input), this.limits()),
    );
    const previous = { rating: review.rating, criteria: review.criteria, comment: review.comment };
    Object.assign(review, content, {
      editCount: review.editCount + 1,
      editedAt: this.clock.now(),
      aiCheckedAt: null,
    });
    await this.reviews.save(review);
    await this.journal.record({
      reviewId: review.id,
      type: 'EDITED',
      actor,
      details: { previous },
    });
    if (isVisible(review.status)) await this.reputation.afterReviewChange(review, 'REVIEW_EDITED');
    return review;
  }

  /** Réponse publique de la personne notée, une seule (MFC-10C §6). */
  async respond(user: AuthUser, reviewId: string, text: string, client: ClientContext) {
    await this.sanctions.assertNotBanned(user.id);
    const review = await this.byId(reviewId);
    applyReviewRule(() => assertCanRespond(review, user.id));
    const response = applyReviewRule(() =>
      assertResponseText(text, this.settings.get('reviews.responseMaxLength'), this.terms()),
    );
    Object.assign(review, {
      response,
      responseAt: this.clock.now(),
      responseStatus: ReviewStatus.Published,
    });
    await this.reviews.save(review);
    await this.journal.record({
      reviewId: review.id,
      type: 'RESPONDED',
      actor: { id: user.id, role: 'USER', client },
    });
    await this.notifier.responded(review);
    return review;
  }

  async editResponse(user: AuthUser, reviewId: string, text: string, client: ClientContext) {
    const review = await this.byId(reviewId);
    if (review.subjectId !== user.id) throw responseForbidden();
    if (!review.responseAt || review.responseStatus === ReviewStatus.Deleted) throw noResponse();
    if (review.responseStatus === ReviewStatus.Flagged) throw underModeration();
    if (review.responseStatus === ReviewStatus.Hidden) throw noResponse();
    applyReviewRule(() =>
      assertResponseEditable(
        review.responseAt!,
        this.clock.now(),
        this.settings.get('reviews.responseEditHours'),
      ),
    );
    const response = applyReviewRule(() =>
      assertResponseText(text, this.settings.get('reviews.responseMaxLength'), this.terms()),
    );
    const previous = review.response;
    Object.assign(review, { response, responseEditedAt: this.clock.now() });
    await this.reviews.save(review);
    await this.journal.record({
      reviewId: review.id,
      type: 'RESPONSE_EDITED',
      actor: { id: user.id, role: 'USER', client },
      details: { previous },
    });
    return review;
  }

  async byId(id: string): Promise<Review> {
    const review = await this.reviews.findOneBy({ id });
    if (!review) throw reviewNotFound();
    return review;
  }

  private async mine(ctx: PartyContext): Promise<Review> {
    const [review] = await this.core
      .ensureDrafts(ctx.booking)
      .then((all) => all.filter((item) => item.authorId === ctx.actor.id));
    if (!review) throw reviewNotFound();
    return review;
  }

  private async authored(id: string, userId: string): Promise<Review> {
    const review = await this.byId(id);
    if (review.authorId !== userId) throw reviewNotFound();
    return review;
  }

  private limits(): ContentLimits {
    return {
      commentMinLength: this.settings.get('reviews.commentMinLength'),
      commentMaxLength: this.settings.get('reviews.commentMaxLength'),
      blockedTerms: this.terms(),
    };
  }

  private terms(): string[] {
    return this.settings.get('reviews.blockedTerms');
  }
}

const otherRole = (role: ReviewerRole) =>
  role === ReviewerRole.Renter ? ReviewerRole.Owner : ReviewerRole.Renter;

const mergeInput = (review: Review, input: ReviewInput): ReviewInput => ({
  rating: input.rating ?? review.rating,
  criteria: input.criteria ?? review.criteria,
  comment: input.comment ?? review.comment,
});
