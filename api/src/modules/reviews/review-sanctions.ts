import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SanctionType } from './domain/moderation';
import { ReviewSanction } from './entities/review-sanction.entity';
import { reviewBanned } from './reviews.errors';

/** Interdiction de publier en cours (MFC-10D §3). */
@Injectable()
export class ReviewSanctions {
  constructor(
    @InjectRepository(ReviewSanction) private readonly sanctions: Repository<ReviewSanction>,
    private readonly clock: Clock,
  ) {}

  async assertNotBanned(userId: string): Promise<void> {
    const bans = await this.sanctions.findBy({
      userId,
      type: SanctionType.ReviewBan,
      liftedAt: IsNull(),
    });
    const now = this.clock.now();
    const active = bans.find((ban) => ban.until === null || ban.until > now);
    if (active) throw reviewBanned(active.until);
  }
}
