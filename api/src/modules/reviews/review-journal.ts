import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { maskIp } from '../../common/masking/mask';
import { ReviewEvent, ReviewEventType } from './entities/review-event.entity';

export interface Actor {
  id: string | null;
  /** RENTER, OWNER, USER, SUPPORT, ADMIN ou SYSTEM. */
  role: string;
  client?: ClientContext | null;
}

export const SYSTEM: Actor = { id: null, role: 'SYSTEM' };

export interface JournalEntry {
  reviewId?: string | null;
  caseId?: string | null;
  type: ReviewEventType;
  actor: Actor;
  details?: Record<string, unknown>;
}

/** Journal des avis et de la modération : ajout seul, IP masquée (MFC-10C §10). */
@Injectable()
export class ReviewJournal {
  constructor(@InjectRepository(ReviewEvent) private readonly events: Repository<ReviewEvent>) {}

  async record(entry: JournalEntry, manager?: EntityManager): Promise<void> {
    const repository = manager?.getRepository(ReviewEvent) ?? this.events;
    await repository.save(
      repository.create({
        reviewId: entry.reviewId ?? null,
        caseId: entry.caseId ?? null,
        type: entry.type,
        actorId: entry.actor.id,
        actorRole: entry.actor.role,
        ipMasked: maskIp(entry.actor.client?.ip ?? null),
        details: entry.details ?? {},
      }),
    );
  }

  ofReview(reviewId: string): Promise<ReviewEvent[]> {
    return this.events.find({ where: { reviewId }, order: { occurredAt: 'ASC' } });
  }

  ofCase(caseId: string): Promise<ReviewEvent[]> {
    return this.events.find({ where: { caseId }, order: { occurredAt: 'ASC' } });
  }
}
