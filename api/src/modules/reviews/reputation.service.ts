import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { BookingParty, BookingStatus } from '../bookings/domain/booking-status';
import { Booking } from '../bookings/entities/booking.entity';
import { KycStatus, User, UserStatus } from '../users/entities/user.entity';
import { VehicleStatus } from '../vehicles/domain/vehicle-status';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { ACTIVE_CASE_STATUSES } from './domain/moderation';
import {
  Badge,
  BadgeRules,
  founderDeadline,
  ownerBadges,
  RatedReview,
  renterBadges,
  reputationStatus,
  ReputationSummary,
  summarize,
  vehicleBadges,
} from './domain/reputation';
import { ReviewerRole } from './domain/review-eligibility';
import { ReviewStatus } from './domain/review-lifecycle';
import { Reputation, ReputationSnapshot, ReputationSubject } from './entities/reputation.entity';
import { ReviewCase } from './entities/review-case.entity';
import { Review } from './entities/review.entity';
import { ReviewJournal, SYSTEM } from './review-journal';
import { ReviewNotifier } from './review-notifier';

const VISIBLE = [ReviewStatus.Published, ReviewStatus.Flagged];
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** Qui est noté par un avis selon le rôle de son auteur. */
export const subjectTypeOf = (authorRole: ReviewerRole): ReputationSubject =>
  authorRole === ReviewerRole.Renter ? 'OWNER' : 'RENTER';

/**
 * Calcul de la réputation (MFC-10B) : immédiat après chaque avis publié, modifié ou modéré, et
 * par balayage pour les badges qui dépendent des réservations (WF-28). Traçable : version de
 * l'algorithme et historique des changements (MFC-10E §6).
 */
@Injectable()
export class ReputationService {
  constructor(
    @InjectRepository(Reputation) private readonly reputations: Repository<Reputation>,
    @InjectRepository(ReputationSnapshot)
    private readonly snapshots: Repository<ReputationSnapshot>,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    @InjectRepository(ReviewCase) private readonly cases: Repository<ReviewCase>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly journal: ReviewJournal,
    private readonly notifier: ReviewNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Réputation enregistrée, calculée à la première lecture. */
  async get(subjectType: ReputationSubject, subjectId: string): Promise<Reputation> {
    return (
      (await this.reputations.findOneBy({ subjectType, subjectId })) ??
      (await this.recompute(subjectType, subjectId, 'FIRST_READ'))
    );
  }

  async afterReviewChange(review: Review, reason: string): Promise<void> {
    await this.recompute(subjectTypeOf(review.authorRole), review.subjectId, reason);
    if (review.authorRole === ReviewerRole.Renter) {
      await this.recompute('VEHICLE', review.vehicleId, reason);
    }
  }

  async recompute(
    subjectType: ReputationSubject,
    subjectId: string,
    reason: string,
  ): Promise<Reputation> {
    const now = this.clock.now();
    const rated = await this.ratedReviews(subjectType, subjectId);
    const summary = summarize(rated, now, this.settings.get('reviews.recencyHalfLifeDays'));
    const { badges, archived } = await this.badgesOf(subjectType, subjectId, summary);
    const anomalies = await this.openAnomalies(subjectType, subjectId);
    const previous = await this.reputations.findOneBy({ subjectType, subjectId });
    const reputation = this.reputations.create({
      subjectType,
      subjectId,
      count: summary.count,
      average: summary.average,
      weightedScore: summary.weightedScore,
      distribution: summary.distribution,
      criteria: summary.criteria,
      badges,
      anomalies,
      status: reputationStatus(
        { summary, badges, anomalies, archived },
        {
          degradedBelow: this.settings.get('reviews.degradedBelow'),
          degradedMinReviews: this.settings.get('reviews.degradedMinReviews'),
        },
      ),
      algorithmVersion: this.settings.get('reviews.algorithmVersion'),
      computedAt: now,
    });
    await this.reputations.save(reputation);
    if (subjectType === 'VEHICLE') {
      await this.vehicles.update(
        { id: subjectId },
        { ratingAverage: summary.average, ratingCount: summary.count },
      );
    }
    if (changed(previous, reputation)) await this.remember(reputation, reason, previous);
    return reputation;
  }

  /** Réputations calculées il y a longtemps : les badges suivent annulations et réactivité. */
  async recomputeStale(): Promise<number> {
    const before = new Date(
      this.clock.now().getTime() - this.settings.get('reviews.recomputeStaleHours') * HOUR_MS,
    );
    const stale = await this.reputations.find({
      where: { computedAt: LessThan(before) },
      order: { computedAt: 'ASC' },
      take: this.settings.get('reviews.recomputeBatchSize'),
    });
    for (const reputation of stale) {
      await this.recompute(reputation.subjectType, reputation.subjectId, 'PERIODIC');
    }
    return stale.length;
  }

  history(subjectType: ReputationSubject, subjectId: string): Promise<ReputationSnapshot[]> {
    return this.snapshots.find({
      where: { subjectType, subjectId },
      order: { recordedAt: 'ASC' },
    });
  }

  private async ratedReviews(type: ReputationSubject, id: string): Promise<RatedReview[]> {
    const where =
      type === 'VEHICLE'
        ? { vehicleId: id, authorRole: ReviewerRole.Renter }
        : {
            subjectId: id,
            authorRole: type === 'OWNER' ? ReviewerRole.Renter : ReviewerRole.Owner,
          };
    const rows = await this.reviews.find({ where: { ...where, status: In(VISIBLE) } });
    return rows.map((row) => ({
      rating: row.rating!,
      criteria: row.criteria,
      publishedAt: row.publishedAt!,
    }));
  }

  private async badgesOf(
    type: ReputationSubject,
    id: string,
    summary: ReputationSummary,
  ): Promise<{ badges: Badge[]; archived: boolean }> {
    const rules: BadgeRules = this.settings.get('reviews.badges');
    if (type === 'VEHICLE') {
      const vehicle = await this.vehicles.findOneBy({ id });
      const archived =
        !vehicle || [VehicleStatus.Archived, VehicleStatus.Deleted].includes(vehicle.status);
      return { badges: archived ? [] : vehicleBadges(summary, rules), archived };
    }
    const user = await this.users.findOneBy({ id });
    const archived = !user || [UserStatus.Deactivated, UserStatus.Deleted].includes(user.status);
    if (archived) return { badges: [], archived };
    const kycVerified = user.kycStatus === KycStatus.Verified;
    const suspended = user.status === UserStatus.Suspended;
    if (type === 'RENTER') {
      return { badges: renterBadges({ summary, kycVerified, suspended }, rules), archived };
    }
    return {
      badges: ownerBadges(
        { summary, kycVerified, suspended, ...(await this.ownerFacts(id)) },
        rules,
      ),
      archived,
    };
  }

  private async ownerFacts(ownerId: string) {
    const yearAgo = new Date(this.clock.now().getTime() - 365 * DAY_MS);
    const completedRentals = await this.bookings.countBy({
      ownerId,
      status: In([BookingStatus.Completed, BookingStatus.Disputed]),
    });
    const founderUntil = founderDeadline(
      this.settings.get('reviews.founderLaunchDate'),
      this.settings.get('reviews.founderWindowDays'),
    );
    const isFounder =
      founderUntil !== null &&
      (await this.bookings.existsBy({
        ownerId,
        status: In([BookingStatus.Completed, BookingStatus.Disputed]),
        endAt: LessThan(founderUntil),
      }));
    const ownerCancellations = await this.bookings
      .createQueryBuilder('b')
      .where('b."ownerId" = :ownerId', { ownerId })
      .andWhere('b."cancelledBy" = :party', { party: BookingParty.Owner })
      .andWhere('b."cancelledAt" >= :yearAgo', { yearAgo })
      .getCount();
    const response = await this.bookings
      .createQueryBuilder('b')
      .select('COUNT(*)', 'responses')
      .addSelect(
        `percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (COALESCE(b."acceptedAt", b."refusedAt") - b."createdAt")) / 60)`,
        'median',
      )
      .where('b."ownerId" = :ownerId', { ownerId })
      .andWhere('b."instantBooking" = false')
      .andWhere('COALESCE(b."acceptedAt", b."refusedAt") IS NOT NULL')
      .getRawOne<{ responses: string; median: number | null }>();
    return {
      completedRentals,
      isFounder,
      ownerCancellations,
      responses: Number(response?.responses ?? 0),
      medianResponseMinutes:
        response?.median === null || response?.median === undefined
          ? null
          : Number(response.median),
    };
  }

  private async openAnomalies(type: ReputationSubject, id: string): Promise<number> {
    const query = this.cases
      .createQueryBuilder('c')
      .innerJoin(Review, 'r', 'r.id = c."reviewId"')
      .where('c.source = :auto', { auto: 'AUTO' })
      .andWhere('c.status IN (:...active)', { active: ACTIVE_CASE_STATUSES });
    if (type === 'VEHICLE') {
      query.andWhere('r."vehicleId" = :id AND r."authorRole" = :role', {
        id,
        role: ReviewerRole.Renter,
      });
    } else {
      query.andWhere('r."subjectId" = :id AND r."authorRole" = :role', {
        id,
        role: type === 'OWNER' ? ReviewerRole.Renter : ReviewerRole.Owner,
      });
    }
    return query.getCount();
  }

  private async remember(
    reputation: Reputation,
    reason: string,
    previous: Reputation | null,
  ): Promise<void> {
    await this.snapshots.save(
      this.snapshots.create({
        subjectType: reputation.subjectType,
        subjectId: reputation.subjectId,
        count: reputation.count,
        average: reputation.average,
        weightedScore: reputation.weightedScore,
        badges: reputation.badges,
        status: reputation.status,
        reason,
        recordedAt: reputation.computedAt,
      }),
    );
    await this.journal.record({
      type: 'RECOMPUTED',
      actor: SYSTEM,
      details: {
        subjectType: reputation.subjectType,
        subjectId: reputation.subjectId,
        reason,
        average: reputation.average,
        weightedScore: reputation.weightedScore,
        badges: reputation.badges,
        status: reputation.status,
        algorithmVersion: reputation.algorithmVersion,
      },
    });
    if (reputation.subjectType === 'VEHICLE') return;
    const before = new Set(previous?.badges ?? []);
    const after = new Set(reputation.badges);
    const awarded = reputation.badges.filter((badge) => !before.has(badge));
    const removed = [...before].filter((badge) => !after.has(badge));
    if (awarded.length || removed.length) {
      await this.notifier.badgesChanged(reputation.subjectId, awarded, removed);
    }
  }
}

/** Le score pondéré glisse avec le temps : seul un vrai changement entre dans l'historique. */
function changed(previous: Reputation | null, next: Reputation): boolean {
  if (!previous) return true;
  return (
    previous.count !== next.count ||
    previous.average !== next.average ||
    previous.status !== next.status ||
    [...previous.badges].sort().join() !== [...next.badges].sort().join()
  );
}
