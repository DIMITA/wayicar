import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, MoreThan, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { maskIp } from '../../common/masking/mask';
import { InspectionEvent, InspectionEventType } from './entities/inspection-event.entity';

export interface Actor {
  id: string | null;
  /** RENTER, OWNER, SUPPORT, ADMIN ou SYSTEM. */
  role: string;
  client?: ClientContext | null;
}

export const SYSTEM: Actor = { id: null, role: 'SYSTEM' };

export interface JournalEntry {
  bookingId: string;
  inspectionId?: string | null;
  type: InspectionEventType;
  actor: Actor;
  details?: Record<string, unknown>;
}

const MINUTE_MS = 60_000;

/** Journal d'audit des états des lieux (MFC-08 §8) : ajout seul, IP masquée. */
@Injectable()
export class InspectionJournal {
  constructor(
    @InjectRepository(InspectionEvent) private readonly events: Repository<InspectionEvent>,
    private readonly clock: Clock,
  ) {}

  async record(entry: JournalEntry, manager?: EntityManager): Promise<void> {
    const repository = manager?.getRepository(InspectionEvent) ?? this.events;
    await repository.save(
      repository.create({
        bookingId: entry.bookingId,
        inspectionId: entry.inspectionId ?? null,
        type: entry.type,
        actorId: entry.actor.id,
        actorRole: entry.actor.role,
        ipMasked: maskIp(entry.actor.client?.ip ?? null),
        details: entry.details ?? {},
      }),
    );
  }

  /** Consultation (MFC-08F §6) : une ligne par lecteur et par objet dans la fenêtre. */
  async viewed(entry: JournalEntry, windowMinutes: number): Promise<void> {
    if (windowMinutes > 0) {
      const recent = await this.events.existsBy({
        bookingId: entry.bookingId,
        inspectionId: entry.inspectionId ?? undefined,
        type: entry.type,
        actorId: entry.actor.id ?? undefined,
        occurredAt: MoreThan(new Date(this.clock.now().getTime() - windowMinutes * MINUTE_MS)),
      });
      if (recent) return;
    }
    await this.record(entry);
  }

  history(bookingId: string): Promise<InspectionEvent[]> {
    return this.events.find({ where: { bookingId }, order: { occurredAt: 'ASC' } });
  }
}
