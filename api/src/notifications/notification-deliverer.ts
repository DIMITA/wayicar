import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { DeliveryFailure, FailureKind } from '../messaging/delivery-failure';
import { MessageSender } from '../messaging/message-sender';
import { PushSender } from '../messaging/push-sender';
import { User } from '../modules/users/entities/user.entity';
import { SettingsService } from '../settings/settings.service';
import {
  classifyFailure,
  ClassifiedFailure,
  DeliveryStatus,
  fitText,
  nextAttemptAt,
} from './domain/delivery';
import { NotificationChannel as Ch } from './domain/notification-catalog';
import { fallbackChannel } from './domain/routing';
import { InboxNotification } from './entities/inbox-notification.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { destinationOf, NotificationEngine } from './notification-engine';
import { NotificationJournal } from './notification-journal';
import { NotificationJob, NotificationScheduler } from './ports/notification-scheduler';
import { NotificationPreferencesService } from './preferences.service';
import { PushDevicesService } from './push-devices.service';

const LOCK_MS = 60_000;

/** Une tentative d'envoi, puis relance, échec définitif et bascule de canal (MFC-09C §5). */
@Injectable()
export class NotificationDeliverer {
  private readonly logger = new Logger('NotificationDelivery');

  constructor(
    @InjectRepository(NotificationDelivery)
    private readonly deliveries: Repository<NotificationDelivery>,
    @InjectRepository(InboxNotification) private readonly inbox: Repository<InboxNotification>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly sender: MessageSender,
    private readonly push: PushSender,
    private readonly devices: PushDevicesService,
    private readonly preferences: NotificationPreferencesService,
    private readonly engine: NotificationEngine,
    private readonly scheduler: NotificationScheduler,
    private readonly journal: NotificationJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async deliver(deliveryId: string): Promise<void> {
    const delivery = await this.claim(deliveryId);
    if (!delivery) return;
    const notification = await this.inbox.findOneBy({ id: delivery.notificationId });
    if (!notification) return;
    if (delivery.expiresAt.getTime() <= this.clock.now().getTime()) {
      return this.expire(delivery);
    }
    try {
      const providerMessageId = await this.send(delivery, notification);
      await this.sent(delivery, providerMessageId);
    } catch (error) {
      await this.failed(delivery, notification, classifyFailure(error));
    }
  }

  /** Tentatives dues dont la tâche a été perdue, envois périmés (balayage). */
  async sweep(): Promise<{ retried: number; expired: number }> {
    const now = this.clock.now();
    const due = await this.deliveries
      .createQueryBuilder('delivery')
      .select('delivery.id', 'id')
      .where('delivery.status = :status', { status: DeliveryStatus.Pending })
      .andWhere('delivery.nextAttemptAt <= :now', { now })
      .andWhere('(delivery.lockedUntil IS NULL OR delivery.lockedUntil < :now)', { now })
      .orderBy('delivery.nextAttemptAt', 'ASC')
      .limit(500)
      .getRawMany<{ id: string }>();
    let expired = 0;
    for (const { id } of due) {
      await this.deliver(id);
      const after = await this.deliveries.findOneBy({ id });
      if (after?.status === DeliveryStatus.Expired) expired += 1;
    }
    return { retried: due.length - expired, expired };
  }

  /** Verrou de la tentative : deux exécutions simultanées n'envoient qu'une fois. */
  private async claim(id: string): Promise<NotificationDelivery | null> {
    const now = this.clock.now();
    const result = await this.deliveries
      .createQueryBuilder()
      .update(NotificationDelivery)
      .set({ lockedUntil: new Date(now.getTime() + LOCK_MS), attempts: () => '"attempts" + 1' })
      .where('id = :id', { id })
      .andWhere('status = :status', { status: DeliveryStatus.Pending })
      .andWhere('("nextAttemptAt" IS NULL OR "nextAttemptAt" <= :now)', { now })
      .andWhere('("lockedUntil" IS NULL OR "lockedUntil" < :now)', { now })
      .returning('*')
      .execute();
    const rows = result.raw as NotificationDelivery[];
    return rows.length > 0 ? this.deliveries.create(rows[0]) : null;
  }

  private async send(delivery: NotificationDelivery, notification: InboxNotification) {
    switch (delivery.channel) {
      case Ch.Sms: {
        const receipt = await this.sender.send({
          channel: 'SMS',
          to: delivery.destination!,
          text: fitText(notification.body, this.settings.get('notifications.smsMaxLength')),
        });
        return receipt?.providerMessageId ?? null;
      }
      case Ch.Email: {
        const receipt = await this.sender.send({
          channel: 'EMAIL',
          to: delivery.destination!,
          subject: notification.title,
          text: notification.body,
        });
        return receipt?.providerMessageId ?? null;
      }
      case Ch.Push:
        return this.sendPush(delivery, notification);
    }
  }

  private async sendPush(delivery: NotificationDelivery, notification: InboxNotification) {
    const tokens = (await this.devices.tokensOf(delivery.userId)).map((device) => device.token);
    if (tokens.length === 0) {
      throw new DeliveryFailure('NO_DEVICE', FailureKind.Permanent, 'Aucun appareil enregistré.');
    }
    const result = await this.push.send({
      tokens,
      title: fitText(notification.title, this.settings.get('notifications.pushTitleMaxLength')),
      body: fitText(notification.body, this.settings.get('notifications.pushBodyMaxLength')),
      data: {
        notificationId: notification.id,
        ...(notification.linkType ? { linkType: notification.linkType } : {}),
        ...(notification.linkId ? { linkId: notification.linkId } : {}),
      },
    });
    await this.devices.forget(result.invalidTokens);
    if (result.invalidTokens.length >= tokens.length) {
      throw new DeliveryFailure('TOKEN_EXPIRED', FailureKind.Permanent, 'Jetons push expirés.');
    }
    return result.providerMessageId ?? null;
  }

  private async sent(delivery: NotificationDelivery, providerMessageId: string | null) {
    await this.deliveries.update(delivery.id, {
      status: DeliveryStatus.Sent,
      sentAt: this.clock.now(),
      providerMessageId,
      lockedUntil: null,
      nextAttemptAt: null,
      lastErrorCode: null,
      lastErrorMessage: null,
    });
    await this.journal.record({
      type: 'SENT',
      notificationId: delivery.notificationId,
      deliveryId: delivery.id,
      details: { channel: delivery.channel, attempt: delivery.attempts },
    });
  }

  private async failed(
    delivery: NotificationDelivery,
    notification: InboxNotification,
    failure: ClassifiedFailure,
  ): Promise<void> {
    const now = this.clock.now();
    const policy = {
      maxAttempts: this.settings.get('notifications.maxAttempts'),
      retryDelaysSeconds: this.settings.get('notifications.retryDelaysSeconds'),
      quotaRetryDelaySeconds: this.settings.get('notifications.quotaRetryDelaySeconds'),
    };
    const next = nextAttemptAt(delivery.attempts, failure.kind, now, policy);
    const error = { lastErrorCode: failure.code, lastErrorMessage: failure.message.slice(0, 500) };
    this.logger.warn(`Envoi ${delivery.channel} ${delivery.id} en échec : ${failure.code}`);
    if (next && next.getTime() < delivery.expiresAt.getTime()) {
      await this.deliveries.update(delivery.id, {
        ...error,
        nextAttemptAt: next,
        lockedUntil: null,
      });
      await this.journal.record({
        type: 'RETRY_SCHEDULED',
        notificationId: delivery.notificationId,
        deliveryId: delivery.id,
        details: { ...error, attempt: delivery.attempts, runAt: next },
      });
      await this.scheduler.schedule({
        job: NotificationJob.Deliver,
        targetId: delivery.id,
        runAt: next,
      });
      return;
    }
    await this.deliveries.update(delivery.id, {
      ...error,
      status: DeliveryStatus.Failed,
      failedAt: now,
      nextAttemptAt: null,
      lockedUntil: null,
    });
    await this.journal.record({
      type: 'FAILED',
      notificationId: delivery.notificationId,
      deliveryId: delivery.id,
      details: { ...error, attempts: delivery.attempts },
    });
    await this.fallBack(delivery, notification);
  }

  private async fallBack(delivery: NotificationDelivery, notification: InboxNotification) {
    const user = await this.users.findOneBy({ id: delivery.userId });
    if (!user) return;
    const siblings = await this.deliveries.findBy({ notificationId: notification.id });
    const preferences = await this.preferences.of(user.id);
    const channel = fallbackChannel(
      delivery.channel,
      siblings.map((sibling) => sibling.channel),
      { category: notification.category, priority: notification.priority },
      preferences,
      { [Ch.Push]: false, [Ch.Email]: !!user.email, [Ch.Sms]: !!user.phone },
    );
    if (!channel) return;
    const replacement = await this.engine.plan(
      notification,
      user,
      channel,
      destinationOf(user, channel),
      preferences,
      delivery.id,
    );
    await this.journal.record({
      type: 'FALLBACK',
      notificationId: notification.id,
      deliveryId: delivery.id,
      details: { from: delivery.channel, to: channel, replacementId: replacement.id },
    });
  }

  private async expire(delivery: NotificationDelivery): Promise<void> {
    await this.deliveries.update(delivery.id, {
      status: DeliveryStatus.Expired,
      lockedUntil: null,
      nextAttemptAt: null,
    });
    await this.journal.record({
      type: 'EXPIRED',
      notificationId: delivery.notificationId,
      deliveryId: delivery.id,
    });
  }
}
