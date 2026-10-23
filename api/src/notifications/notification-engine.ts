import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { User, UserStatus } from '../modules/users/entities/user.entity';
import { SettingsService } from '../settings/settings.service';
import { DeliveryStatus } from './domain/delivery';
import {
  ExternalChannel,
  NotificationChannel as Ch,
  NotificationPriority as P,
  ruleOf,
  TemplateRule,
} from './domain/notification-catalog';
import { NotificationPreferences } from './domain/preferences';
import { deferUntil, selectChannels } from './domain/routing';
import { InboxNotification } from './entities/inbox-notification.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { NotificationJournal } from './notification-journal';
import { Notification, NotificationLink, NotificationService } from './notification.service';
import { NotificationJob, NotificationScheduler } from './ports/notification-scheduler';
import { NotificationPreferencesService, timezoneOfPhone } from './preferences.service';
import { PushDevicesService } from './push-devices.service';
import { TemplateCatalogService } from './template-catalog.service';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const UNIQUE_VIOLATION = '23505';

/** Contenu déjà rédigé : campagne ou message de l'équipe (MFC-09E). */
export interface Dispatch {
  userId: string;
  rule: TemplateRule;
  title: string;
  body: string;
  template?: string | null;
  templateVersion?: number;
  link?: NotificationLink;
  eventKey?: string;
  campaignId?: string;
  /** Canaux choisis par l'auteur ; absents : selon la priorité (D-058). */
  channels?: ExternalChannel[];
  extraEmail?: string;
}

export interface DispatchResult {
  notificationId: string | null;
  channels: ExternalChannel[];
}

/**
 * Moteur de notification (MFC-09 §5) : destinataire, modèle, priorité, canaux selon les
 * préférences, puis un envoi programmé par canal. Le centre de notifications reçoit tout.
 */
@Injectable()
export class NotificationEngine extends NotificationService {
  private readonly logger = new Logger('Notifications');

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(InboxNotification) private readonly inbox: Repository<InboxNotification>,
    @InjectRepository(NotificationDelivery)
    private readonly deliveries: Repository<NotificationDelivery>,
    private readonly preferences: NotificationPreferencesService,
    private readonly devices: PushDevicesService,
    private readonly templates: TemplateCatalogService,
    private readonly scheduler: NotificationScheduler,
    private readonly journal: NotificationJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {
    super();
  }

  async notify({ userId, template, params = {}, extraEmail, link, eventKey }: Notification) {
    try {
      const user = await this.users.findOneBy({ id: userId });
      if (!user) return this.recipientNotFound(userId, template);
      const { subject, text, version } = await this.templates.render(template, {
        firstName: user.firstName,
        ...params,
      });
      await this.dispatch(
        {
          userId,
          rule: ruleOf(template),
          title: subject,
          body: text,
          template,
          templateVersion: version,
          link,
          eventKey,
          extraEmail,
        },
        user,
      );
    } catch (error) {
      this.logger.error(`Notification ${template} à ${userId} non enregistrée : ${String(error)}`);
    }
  }

  async dispatch(input: Dispatch, known?: User): Promise<DispatchResult> {
    const user = known ?? (await this.users.findOneBy({ id: input.userId }));
    if (!user || user.status === UserStatus.Deleted) {
      await this.recipientNotFound(input.userId, input.template ?? input.campaignId ?? null);
      return { notificationId: null, channels: [] };
    }
    const notification = await this.store(input);
    if (!notification) {
      await this.journal.record({
        type: 'DUPLICATE_IGNORED',
        details: { userId: user.id, eventKey: input.eventKey },
      });
      return { notificationId: null, channels: [] };
    }
    await this.journal.record({
      type: 'CREATED',
      notificationId: notification.id,
      details: { template: input.template ?? null, campaignId: input.campaignId ?? null },
    });
    const preferences = await this.preferences.of(user.id);
    const channels = selectChannels({
      rule: input.rule,
      preferences,
      reachable: await this.reachable(user),
      wanted: input.channels,
    });
    for (const channel of channels) {
      await this.plan(notification, user, channel, destinationOf(user, channel), preferences);
    }
    if (input.extraEmail) {
      await this.plan(notification, user, Ch.Email, input.extraEmail, preferences);
    }
    return { notificationId: notification.id, channels };
  }

  /** Nouvel envoi sur un canal : bascule, relance par le support. */
  async plan(
    notification: InboxNotification,
    user: User,
    channel: ExternalChannel,
    destination: string | null,
    preferences: NotificationPreferences,
    fallbackOf: string | null = null,
  ): Promise<NotificationDelivery> {
    const now = this.clock.now();
    const runAt =
      deferUntil(
        now,
        timezoneOfPhone(user.phone),
        preferences.quietHours,
        notification.priority,
        channel,
      ) ?? now;
    const delivery = await this.deliveries.save(
      this.deliveries.create({
        notificationId: notification.id,
        userId: user.id,
        channel,
        destination,
        status: DeliveryStatus.Pending,
        nextAttemptAt: runAt,
        fallbackOf,
        createdAt: now,
        expiresAt: new Date(
          runAt.getTime() + this.settings.get('notifications.deliveryTtlHours') * HOUR_MS,
        ),
      }),
    );
    if (await this.overSmsQuota(notification, delivery)) return this.rateLimited(delivery);
    await this.journal.record({
      type: 'SCHEDULED',
      notificationId: notification.id,
      deliveryId: delivery.id,
      details: { channel, runAt, deferred: runAt.getTime() > now.getTime() },
    });
    await this.scheduler.schedule({ job: NotificationJob.Deliver, targetId: delivery.id, runAt });
    return delivery;
  }

  /** Enregistre la notification, ou null si l'événement a déjà été notifié. */
  private async store(input: Dispatch): Promise<InboxNotification | null> {
    const now = this.clock.now();
    try {
      return await this.inbox.save(
        this.inbox.create({
          userId: input.userId,
          template: input.template ?? null,
          templateVersion: input.templateVersion ?? 1,
          category: input.rule.category,
          priority: input.rule.priority,
          title: input.title.slice(0, 200),
          body: input.body,
          linkType: input.link?.type ?? null,
          linkId: input.link?.id ?? null,
          eventKey: input.eventKey ?? null,
          campaignId: input.campaignId ?? null,
          createdAt: now,
          expiresAt: new Date(
            now.getTime() + this.settings.get('notifications.inboxRetentionDays') * DAY_MS,
          ),
        }),
      );
    } catch (error) {
      if ((error as { code?: string }).code === UNIQUE_VIOLATION && input.eventKey) return null;
      throw error;
    }
  }

  private async reachable(user: User): Promise<Record<ExternalChannel, boolean>> {
    return {
      [Ch.Push]: await this.devices.hasDevice(user.id),
      [Ch.Email]: !!user.email,
      [Ch.Sms]: !!user.phone,
    };
  }

  /** Anti-spam : au-delà du plafond horaire, un SMS non critique ne part pas. */
  private async overSmsQuota(
    notification: InboxNotification,
    delivery: NotificationDelivery,
  ): Promise<boolean> {
    if (delivery.channel !== Ch.Sms || notification.priority === P.Critical) return false;
    const sent = await this.deliveries
      .createQueryBuilder('delivery')
      .where('delivery.userId = :userId', { userId: delivery.userId })
      .andWhere('delivery.channel = :channel', { channel: Ch.Sms })
      .andWhere('delivery.createdAt >= :since', {
        since: new Date(this.clock.now().getTime() - HOUR_MS),
      })
      .andWhere('delivery.id <> :id', { id: delivery.id })
      .andWhere(`delivery.lastErrorCode IS DISTINCT FROM 'USER_RATE_LIMIT'`)
      .getCount();
    return sent >= this.settings.get('notifications.smsPerUserPerHour');
  }

  private async rateLimited(delivery: NotificationDelivery): Promise<NotificationDelivery> {
    const now = this.clock.now();
    await this.deliveries.update(delivery.id, {
      status: DeliveryStatus.Failed,
      failedAt: now,
      nextAttemptAt: null,
      lastErrorCode: 'USER_RATE_LIMIT',
      lastErrorMessage: 'Plafond horaire de SMS atteint pour cet utilisateur.',
    });
    await this.journal.record({
      type: 'RATE_LIMITED',
      notificationId: delivery.notificationId,
      deliveryId: delivery.id,
    });
    return { ...delivery, status: DeliveryStatus.Failed };
  }

  private async recipientNotFound(userId: string, source: string | null): Promise<void> {
    this.logger.warn(`Destinataire ${userId} introuvable pour ${source ?? 'une notification'}`);
    await this.journal.record({ type: 'RECIPIENT_NOT_FOUND', details: { userId, source } });
  }
}

export function destinationOf(user: User, channel: ExternalChannel): string | null {
  if (channel === Ch.Sms) return user.phone;
  if (channel === Ch.Email) return user.email;
  return null;
}
