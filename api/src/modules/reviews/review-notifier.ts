import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate as T } from '../../notifications/templates';
import { formatDateTime } from '../bookings/booking-notifier';
import { Booking } from '../bookings/entities/booking.entity';
import { User } from '../users/entities/user.entity';
import { timezoneOf } from '../vehicles/domain/vehicle-details';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { ModerationDecision, SanctionType } from './domain/moderation';
import { Badge } from './domain/reputation';
import type { ReviewCase, ReviewTarget } from './entities/review-case.entity';
import type { Review } from './entities/review.entity';

export const BADGE_LABELS: Record<Badge, string> = {
  [Badge.VerifiedHost]: 'Hôte vérifié',
  [Badge.FounderHost]: 'Hôte fondateur',
  [Badge.SuperHost]: 'Super Hôte',
  [Badge.FastResponder]: 'Réponse rapide',
  [Badge.ReliableDriver]: 'Conducteur fiable',
  [Badge.PremiumVehicle]: 'Véhicule premium',
};

const DECISION_LABELS: Record<ModerationDecision, string> = {
  [ModerationDecision.Keep]: 'le contenu est maintenu',
  [ModerationDecision.Hide]: 'le contenu est masqué',
  [ModerationDecision.Delete]: 'le contenu est supprimé',
  [ModerationDecision.Restore]: 'le contenu est remis en ligne',
};

const CONTENT_LABELS: Record<ReviewTarget, string> = { REVIEW: 'avis', RESPONSE: 'réponse' };

const SANCTION_TEXT: Record<SanctionType, (until: string) => string> = {
  [SanctionType.Warning]: () =>
    'vous recevez un avertissement. En cas de nouveau manquement, vous ne pourrez plus publier d’avis pendant un temps.',
  [SanctionType.ReviewBan]: (until) =>
    `vous ne pouvez plus publier d’avis ni de réponse jusqu’au ${until}.`,
  [SanctionType.AccountReview]: () =>
    'votre compte est transmis au support, qui peut le suspendre après plusieurs manquements.',
};

const BADGE_CRITERIA: Record<Badge, string> = {
  [Badge.VerifiedHost]: 'il demande une identité vérifiée et une location terminée.',
  [Badge.FounderHost]: 'il récompense une première location terminée pendant le lancement.',
  [Badge.SuperHost]:
    'il demande une note d’au moins 4,8 sur plusieurs locations et aucune annulation de votre part.',
  [Badge.FastResponder]: 'il demande de répondre rapidement aux demandes de réservation.',
  [Badge.ReliableDriver]: 'il demande une identité vérifiée et des avis très positifs.',
  [Badge.PremiumVehicle]: 'il demande une excellente satisfaction sur le véhicule.',
};

/** Notifications de MFC-10A §10 et MFC-10C, MFC-10D, WF-28. */
@Injectable()
export class ReviewNotifier {
  constructor(
    private readonly notifications: NotificationService,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async invited(review: Review): Promise<void> {
    await this.toAuthor(review, T.ReviewInvitation, `review-invite:${review.id}`);
  }

  async reminded(review: Review): Promise<void> {
    await this.toAuthor(review, T.ReviewReminder, `review-remind:${review.id}`);
  }

  async published(review: Review): Promise<void> {
    await this.send(
      review.subjectId,
      T.ReviewPublished,
      review,
      {
        author: await this.firstName(review.authorId),
        rating: String(review.rating ?? ''),
      },
      `review-published:${review.id}`,
    );
  }

  async responded(review: Review): Promise<void> {
    await this.send(review.authorId, T.ReviewResponded, review, {
      author: await this.firstName(review.subjectId),
    });
  }

  async reported(review: Review, reviewCase: ReviewCase): Promise<void> {
    const author = reviewCase.target === 'REVIEW' ? review.authorId : review.subjectId;
    await this.send(
      author,
      T.ReviewReported,
      review,
      {
        content: CONTENT_LABELS[reviewCase.target],
        case: reviewCase.reference,
      },
      `review-reported:${reviewCase.id}`,
    );
  }

  async infoRequested(userIds: string[], review: Review, reviewCase: ReviewCase): Promise<void> {
    for (const userId of userIds) {
      await this.send(userId, T.ReviewInfoRequested, review, {
        case: reviewCase.reference,
        message: reviewCase.infoRequest ?? '',
      });
    }
  }

  async moderated(
    userIds: string[],
    review: Review,
    reviewCase: ReviewCase,
    appealDeadline: Date | null,
  ): Promise<void> {
    const timezone = await this.timezone(review);
    const appeal = appealDeadline
      ? `Vous pouvez contester cette décision jusqu’au ${formatDateTime(appealDeadline, timezone)}.`
      : '';
    for (const userId of userIds) {
      await this.send(userId, T.ReviewModerated, review, {
        content: CONTENT_LABELS[reviewCase.target],
        case: reviewCase.reference,
        decision: DECISION_LABELS[reviewCase.decision!],
        reason: reviewCase.decisionReason ?? '',
        appeal,
      });
    }
  }

  async appealDecided(userIds: string[], review: Review, reviewCase: ReviewCase): Promise<void> {
    for (const userId of userIds) {
      await this.send(userId, T.ReviewAppealDecided, review, {
        case: reviewCase.reference,
        decision: DECISION_LABELS[reviewCase.decision!],
        reason: reviewCase.decisionReason ?? '',
      });
    }
  }

  async sanctioned(
    userId: string,
    review: Review,
    reviewCase: ReviewCase,
    type: SanctionType,
    until: Date | null,
  ): Promise<void> {
    const timezone = await this.timezone(review);
    await this.send(userId, T.ReviewSanctioned, review, {
      case: reviewCase.reference,
      sanction: SANCTION_TEXT[type](until ? formatDateTime(until, timezone) : ''),
      reason: reviewCase.decisionReason ?? '',
    });
  }

  async badgesChanged(userId: string, awarded: Badge[], removed: Badge[]): Promise<void> {
    for (const badge of awarded) {
      await this.notifications.notify({
        userId,
        template: T.BadgeAwarded,
        params: { badge: BADGE_LABELS[badge] },
      });
    }
    for (const badge of removed) {
      await this.notifications.notify({
        userId,
        template: T.BadgeRemoved,
        params: { badge: BADGE_LABELS[badge], criteria: BADGE_CRITERIA[badge] },
      });
    }
  }

  private async toAuthor(review: Review, template: T, eventKey: string): Promise<void> {
    await this.send(
      review.authorId,
      template,
      review,
      {
        other: await this.firstName(review.subjectId),
        deadline: formatDateTime(review.deadline, await this.timezone(review)),
      },
      eventKey,
    );
  }

  private async send(
    userId: string,
    template: T,
    review: Review,
    extra: Record<string, string>,
    eventKey?: string,
  ): Promise<void> {
    const booking = await this.bookings.findOneBy({ id: review.bookingId });
    const vehicle = await this.vehicles.findOneBy({ id: review.vehicleId });
    await this.notifications.notify({
      userId,
      template,
      link: { type: 'BOOKING', id: review.bookingId },
      eventKey,
      params: {
        reference: booking?.reference ?? '',
        vehicle: vehicle ? `${vehicle.brand} ${vehicle.model}` : 'le véhicule',
        ...extra,
      },
    });
  }

  private async timezone(review: Review): Promise<string> {
    const vehicle = await this.vehicles.findOneBy({ id: review.vehicleId });
    return timezoneOf(vehicle?.countryCode ?? null);
  }

  private async firstName(userId: string): Promise<string> {
    return (await this.users.findOneBy({ id: userId }))?.firstName ?? 'l’autre partie';
  }
}
