import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import {
  ACTIVE_CASE_STATUSES,
  CaseAction,
  CaseStatus,
  caseTransition,
  isClosable,
} from './domain/moderation';
import { ReviewStatus } from './domain/review-lifecycle';
import { CaseSource, ReviewCase, ReviewTarget } from './entities/review-case.entity';
import { Review } from './entities/review.entity';
import { ReviewJournal, SYSTEM } from './review-journal';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const newReference = () =>
  `SIG-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

/** Dossiers de modération (MFC-10D) : un dossier actif par contenu, qui regroupe les signalements. */
@Injectable()
export class ReviewCases {
  constructor(
    @InjectRepository(ReviewCase) private readonly cases: Repository<ReviewCase>,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    private readonly journal: ReviewJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  active(reviewId: string, target: ReviewTarget): Promise<ReviewCase | null> {
    return this.cases.findOneBy({ reviewId, target, status: In(ACTIVE_CASE_STATUSES) });
  }

  /** Dossier actif du contenu, ou nouveau dossier ; le contenu passe « signalé ». */
  async openOrJoin(
    review: Review,
    target: ReviewTarget,
    source: CaseSource,
  ): Promise<{ reviewCase: ReviewCase; created: boolean }> {
    const existing = await this.active(review.id, target);
    if (existing) return { reviewCase: existing, created: false };
    const reviewCase = await this.cases.save(
      this.cases.create({
        reference: newReference(),
        reviewId: review.id,
        target,
        status: CaseStatus.Open,
        source,
      }),
    );
    await this.flag(review, target);
    return { reviewCase, created: true };
  }

  /** Un contenu signalé reste visible pendant l'examen (02 §10 étape 56). */
  private async flag(review: Review, target: ReviewTarget): Promise<void> {
    if (target === 'REVIEW' && review.status === ReviewStatus.Published) {
      await this.reviews.update({ id: review.id }, { status: ReviewStatus.Flagged });
      review.status = ReviewStatus.Flagged;
    }
    if (target === 'RESPONSE' && review.responseStatus === ReviewStatus.Published) {
      await this.reviews.update({ id: review.id }, { responseStatus: ReviewStatus.Flagged });
      review.responseStatus = ReviewStatus.Flagged;
    }
  }

  /** Dossiers résolus dont le délai de recours est passé (MFC-10D §5 étape 7). */
  async closeDue(): Promise<number> {
    const windowDays = this.settings.get('reviews.appealWindowDays');
    const now = this.clock.now();
    const resolved = await this.cases.findBy({ status: CaseStatus.Resolved });
    let closed = 0;
    for (const reviewCase of resolved.filter((item) => isClosable(item, now, windowDays))) {
      const status = caseTransition(reviewCase.status, CaseAction.Close);
      const result = await this.cases.update(
        { id: reviewCase.id, status: CaseStatus.Resolved },
        { status, closedAt: now },
      );
      if (result.affected !== 1) continue;
      closed += 1;
      await this.journal.record({
        reviewId: reviewCase.reviewId,
        caseId: reviewCase.id,
        type: 'CASE_CLOSED',
        actor: SYSTEM,
      });
    }
    return closed;
  }
}
