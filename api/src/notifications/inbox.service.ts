import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, IsNull, Repository, SelectQueryBuilder } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { DeliveryStatus } from './domain/delivery';
import { assertCanHide, InboxStatus } from './domain/inbox';
import { NotificationChannel } from './domain/notification-catalog';
import { InboxNotification } from './entities/inbox-notification.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { NotificationEventType } from './entities/notification-event.entity';
import { NotificationJournal } from './notification-journal';
import { InboxQueryDto } from './notifications.dto';
import { applyNotificationRule, notificationNotFound } from './notifications.errors';
import { inboxView } from './notifications.view';
import { SettingsService } from '../settings/settings.service';

type Action = 'read' | 'unread' | 'archive' | 'unarchive' | 'delete';

const EVENTS: Record<Action, NotificationEventType> = {
  read: 'MARKED_READ',
  unread: 'MARKED_UNREAD',
  archive: 'ARCHIVED',
  unarchive: 'UNARCHIVED',
  delete: 'DELETED',
};

/**
 * Centre de notifications (MFC-09D) : alertes critiques non lues en tête, puis les plus
 * récentes. Suppression logique ; chaque action est journalisée.
 */
@Injectable()
export class InboxService {
  constructor(
    @InjectRepository(InboxNotification) private readonly inbox: Repository<InboxNotification>,
    @InjectRepository(NotificationDelivery)
    private readonly deliveries: Repository<NotificationDelivery>,
    private readonly journal: NotificationJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async list(userId: string, query: InboxQueryDto) {
    const now = this.clock.now();
    const pageSize = Math.min(query.pageSize ?? 20, this.settings.get('notifications.pageMaxSize'));
    const page = query.page ?? 1;
    const builder = this.visible(userId, now).andWhere('n.status = ANY(:statuses)', {
      statuses:
        query.view === 'archived' ? [InboxStatus.Archived] : [InboxStatus.Unread, InboxStatus.Read],
    });
    if (query.unread) builder.andWhere('n.readAt IS NULL');
    if (query.category) builder.andWhere('n.category = :category', { category: query.category });
    if (query.priority) builder.andWhere('n.priority = :priority', { priority: query.priority });
    if (query.q) {
      const like = `%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      builder.andWhere(
        new Brackets((where) =>
          where.where('n.title ILIKE :like', { like }).orWhere('n.body ILIKE :like', { like }),
        ),
      );
    }
    const [items, total] = await builder
      .orderBy(`CASE WHEN n.priority = 'CRITICAL' AND n."readAt" IS NULL THEN 0 ELSE 1 END`, 'ASC')
      .addOrderBy('n.createdAt', 'DESC')
      .addOrderBy('n.id', 'DESC')
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .getManyAndCount();
    return {
      items: items.map((item) => inboxView(item, now)),
      total,
      page,
      pageSize,
      unreadCount: await this.unreadCount(userId),
    };
  }

  unreadCount(userId: string): Promise<number> {
    return this.visible(userId, this.clock.now())
      .andWhere('n.status = :status', { status: InboxStatus.Unread })
      .getCount();
  }

  async get(userId: string, id: string) {
    return inboxView(await this.owned(userId, id), this.clock.now());
  }

  async act(userId: string, id: string, action: Action) {
    const notification = await this.owned(userId, id);
    const now = this.clock.now();
    if (action === 'archive' || action === 'delete') {
      applyNotificationRule(() => assertCanHide(notification));
    }
    const changes = changesFor(action, notification, now);
    await this.inbox.update(notification.id, changes);
    if (action === 'read') await this.markPushRead([notification.id], now);
    await this.journal.record({
      type: EVENTS[action],
      notificationId: notification.id,
      actor: { id: userId, role: 'USER' },
    });
    return inboxView({ ...notification, ...changes }, now);
  }

  /** Tout marquer comme lu, éventuellement dans une catégorie. */
  async readAll(userId: string, category?: string) {
    const now = this.clock.now();
    const where = {
      userId,
      status: InboxStatus.Unread,
      deletedAt: IsNull(),
      ...(category ? { category: category as InboxNotification['category'] } : {}),
    };
    const unread = await this.inbox.find({ where, select: { id: true } });
    const ids = unread.map((notification) => notification.id);
    if (ids.length > 0) {
      await this.inbox.update({ id: In(ids) }, { status: InboxStatus.Read, readAt: now });
      await this.markPushRead(ids, now);
      for (const id of ids) {
        await this.journal.record({
          type: 'MARKED_READ',
          notificationId: id,
          actor: { id: userId, role: 'USER' },
        });
      }
    }
    return { updated: ids.length, unreadCount: await this.unreadCount(userId) };
  }

  /** « Lu » côté canal push : l'utilisateur a ouvert la notification (MFC-09C §7). */
  private async markPushRead(notificationIds: string[], now: Date): Promise<void> {
    await this.deliveries.update(
      {
        notificationId: In(notificationIds),
        channel: NotificationChannel.Push,
        status: In([DeliveryStatus.Sent, DeliveryStatus.Delivered]),
      },
      { status: DeliveryStatus.Read, readAt: now },
    );
  }

  private visible(userId: string, now: Date): SelectQueryBuilder<InboxNotification> {
    return this.inbox
      .createQueryBuilder('n')
      .where('n.userId = :userId', { userId })
      .andWhere('n.deletedAt IS NULL')
      .andWhere('n.expiresAt > :now', { now });
  }

  private async owned(userId: string, id: string): Promise<InboxNotification> {
    const notification = await this.inbox.findOneBy({ id, userId, deletedAt: IsNull() });
    if (!notification) throw notificationNotFound();
    return notification;
  }
}

function changesFor(
  action: Action,
  notification: InboxNotification,
  now: Date,
): Partial<InboxNotification> {
  const readAt = notification.readAt ?? now;
  switch (action) {
    case 'read':
      return {
        readAt,
        status:
          notification.status === InboxStatus.Archived ? InboxStatus.Archived : InboxStatus.Read,
      };
    case 'unread':
      return {
        readAt: null,
        status:
          notification.status === InboxStatus.Archived ? InboxStatus.Archived : InboxStatus.Unread,
      };
    case 'archive':
      return { status: InboxStatus.Archived, archivedAt: now };
    case 'unarchive':
      return {
        status: notification.readAt ? InboxStatus.Read : InboxStatus.Unread,
        archivedAt: null,
      };
    case 'delete':
      return { status: InboxStatus.Deleted, deletedAt: now };
  }
}
