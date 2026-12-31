import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Not, Repository } from 'typeorm';
import { AiGateway } from '../../ai/ai-gateway';
import { REVIEW_PROMPT, reviewVerdict } from '../../ai/prompts';
import { Clock } from '../../common/clock/clock';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { SettingsService } from '../../settings/settings.service';
import { AnomalyKind } from './domain/anomalies';
import { ReviewStatus } from './domain/review-lifecycle';
import { Review } from './entities/review.entity';
import { ReviewCases } from './review-cases';
import { ReviewJournal, SYSTEM } from './review-journal';

const BATCH = 10;
const WINDOW_MS = 7 * 24 * 3_600_000;

/**
 * Contrôle automatique des avis publiés (MFC-15, D-107). Un avis relevé ouvre un dossier de
 * modération et reste visible : seule une personne le masque.
 */
@Injectable()
export class ReviewContentCheck implements OnModuleInit {
  constructor(
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    private readonly cases: ReviewCases,
    private readonly journal: ReviewJournal,
    private readonly ai: AiGateway,
    private readonly settings: SettingsService,
    private readonly tasks: PeriodicTasks,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.tasks.register({ name: 'Contrôle des avis', run: () => this.runDue() });
  }

  /** Modèle injoignable : l'erreur arrête le lot, les avis restants passent au balayage suivant. */
  async runDue(): Promise<void> {
    if (!this.ai.enabled || !this.settings.get('features.aiReviewCheck')) return;
    const now = this.clock.now();
    const due = await this.reviews.find({
      where: {
        status: ReviewStatus.Published,
        comment: Not(IsNull()),
        aiCheckedAt: IsNull(),
        publishedAt: MoreThan(new Date(now.getTime() - WINDOW_MS)),
      },
      order: { publishedAt: 'ASC' },
      take: BATCH,
    });
    for (const review of due) await this.check(review);
  }

  private async check(review: Review): Promise<void> {
    const reply = await this.ai.complete({
      instructions: REVIEW_PROMPT,
      content: review.comment!,
      userId: review.authorId,
    });
    const reason = reviewVerdict(reply);
    const anomalies = reason ? [...review.anomalies, AnomalyKind.SuspectContent] : review.anomalies;
    const claimed = await this.reviews.update(
      { id: review.id, aiCheckedAt: IsNull() },
      { aiCheckedAt: this.clock.now(), anomalies },
    );
    if (!reason || claimed.affected !== 1) return;
    const { reviewCase } = await this.cases.openOrJoin(review, 'REVIEW', 'AUTO');
    await this.journal.record({
      reviewId: review.id,
      caseId: reviewCase.id,
      type: 'ANOMALY_DETECTED',
      actor: SYSTEM,
      details: { anomalies, reason },
    });
  }
}
