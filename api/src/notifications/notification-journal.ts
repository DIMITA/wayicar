import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { NotificationEvent, NotificationEventType } from './entities/notification-event.entity';

export interface NotificationActor {
  id: string | null;
  /** USER, SUPPORT, ADMIN, PROVIDER ou SYSTEM. */
  role: string;
}

export const SYSTEM_ACTOR: NotificationActor = { id: null, role: 'SYSTEM' };

export interface NotificationJournalEntry {
  type: NotificationEventType;
  notificationId?: string | null;
  deliveryId?: string | null;
  campaignId?: string | null;
  actor?: NotificationActor;
  details?: Record<string, unknown>;
}

/** Journal d'audit des envois et des actions (MFC-09F §3) : ajout seul. */
@Injectable()
export class NotificationJournal {
  constructor(
    @InjectRepository(NotificationEvent) private readonly events: Repository<NotificationEvent>,
    private readonly clock: Clock,
  ) {}

  async record(entry: NotificationJournalEntry): Promise<void> {
    const actor = entry.actor ?? SYSTEM_ACTOR;
    await this.events.save(
      this.events.create({
        type: entry.type,
        notificationId: entry.notificationId ?? null,
        deliveryId: entry.deliveryId ?? null,
        campaignId: entry.campaignId ?? null,
        actorId: actor.id,
        actorRole: actor.role,
        details: entry.details ?? {},
        occurredAt: this.clock.now(),
      }),
    );
  }

  forNotification(notificationId: string): Promise<NotificationEvent[]> {
    return this.events.find({ where: { notificationId }, order: { occurredAt: 'ASC' } });
  }

  forCampaign(campaignId: string): Promise<NotificationEvent[]> {
    return this.events.find({
      where: { campaignId },
      order: { occurredAt: 'ASC' },
    });
  }
}
