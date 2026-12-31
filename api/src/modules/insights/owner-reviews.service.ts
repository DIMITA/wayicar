import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReviewerRole } from '../reviews/domain/review-eligibility';
import { ReviewStatus } from '../reviews/domain/review-lifecycle';
import { Reputation } from '../reviews/entities/reputation.entity';
import { Review } from '../reviews/entities/review.entity';
import { localDate } from '../vehicles/domain/vehicle-pricing';
import { acceptance, addDays, cancellations } from './domain/owner-stats';
import { recurringTerms, trustIndex } from './domain/review-insights';
import { OwnerFacts, vehicleLabel } from './owner-facts';
import { OwnerStatisticsService } from './owner-statistics.service';

const YEAR_DAYS = 365;

/** Synthèse des avis reçus (MFC-12H) : évolution, points forts, points à améliorer. */
@Injectable()
export class OwnerReviewsService {
  constructor(
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    @InjectRepository(Reputation) private readonly reputations: Repository<Reputation>,
    private readonly facts: OwnerFacts,
    private readonly stats: OwnerStatisticsService,
  ) {}

  async summary(ownerId: string) {
    const [reviews, reputation, { vehicles, bookings }] = await Promise.all([
      this.reviews.find({
        where: {
          subjectId: ownerId,
          authorRole: ReviewerRole.Renter,
          status: ReviewStatus.Published,
        },
        order: { publishedAt: 'ASC' },
      }),
      this.reputations.findOneBy({ subjectType: 'OWNER', subjectId: ownerId }),
      this.stats.load(ownerId),
    ]);
    const monthOf = (review: Review) =>
      localDate(review.publishedAt!, this.facts.timezone()).slice(0, 7);
    const since = addDays(this.facts.today(), -YEAR_DAYS).slice(0, 7);
    return {
      average: reputation?.average ?? null,
      count: reputation?.count ?? 0,
      distribution: reputation?.distribution ?? null,
      criteria: reputation?.criteria ?? {},
      badges: reputation?.badges ?? [],
      trustIndex: trustIndex({
        average: reputation?.average ?? null,
        count: reputation?.count ?? 0,
        acceptancePercent: acceptance(bookings).percent,
        ownerCancelPercent: cancellations(bookings).ownerPercent,
      }),
      unanswered: reviews.filter((review) => !review.response).length,
      evolution: grouped(reviews, monthOf)
        .filter((entry) => entry.key >= since)
        .map(({ key, ...entry }) => ({ month: key, ...entry })),
      vehicles: grouped(reviews, (review) => review.vehicleId)
        .map(({ key, ...entry }) => ({
          vehicleId: key,
          label: vehicleLabel(vehicles.find((vehicle) => vehicle.id === key)!),
          ...entry,
        }))
        .sort((a, b) => b.average - a.average),
      terms: recurringTerms(reviews),
    };
  }
}

function grouped(reviews: Review[], keyOf: (review: Review) => string) {
  const ratings = new Map<string, number[]>();
  for (const review of reviews) {
    if (review.rating === null) continue;
    ratings.set(keyOf(review), [...(ratings.get(keyOf(review)) ?? []), review.rating]);
  }
  return [...ratings].map(([key, values]) => ({
    key,
    count: values.length,
    average:
      Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) / 100,
  }));
}
