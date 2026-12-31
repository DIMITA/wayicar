import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { toCsv } from '../common/csv/csv';
import { User } from '../modules/users/entities/user.entity';
import { PeriodicTasks } from '../common/jobs/periodic-tasks';
import { EvidenceHoldsService } from '../modules/administration/evidence-holds.service';
import { SettingsService } from '../settings/settings.service';
import { DeliveryStatus } from './domain/delivery';
import { EXTERNAL_CHANNELS, ExternalChannel } from './domain/notification-catalog';
import { InboxNotification } from './entities/inbox-notification.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { destinationOf, NotificationEngine } from './notification-engine';
import { NotificationActor, NotificationJournal } from './notification-journal';
import { AdminNotificationQueryDto, NotificationStatsQueryDto } from './notifications.dto';
import { notificationNotFound, nothingToResend } from './notifications.errors';
import { deliveryView, inboxView, maskDestination } from './notifications.view';
import { NotificationPreferencesService } from './preferences.service';

const DAY_MS = 86_400_000;
const EXPORT_MAX_ROWS = 10_000;
const RESENDABLE = [DeliveryStatus.Failed, DeliveryStatus.Expired];

/** Historique, suivi, relance et purge des notifications (MFC-09F), pour le support et l'administration. */
@Injectable()
export class NotificationAdminService implements OnModuleInit {
  constructor(
    @InjectRepository(InboxNotification) private readonly inbox: Repository<InboxNotification>,
    @InjectRepository(NotificationDelivery)
    private readonly deliveries: Repository<NotificationDelivery>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly engine: NotificationEngine,
    private readonly preferences: NotificationPreferencesService,
    private readonly journal: NotificationJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    private readonly holds: EvidenceHoldsService,
    private readonly tasks: PeriodicTasks,
  ) {}

  onModuleInit(): void {
    this.tasks.register({ name: 'Historique des notifications', run: () => this.purge() });
  }

  async search(query: AdminNotificationQueryDto) {
    const pageSize = query.pageSize ?? 50;
    const page = query.page ?? 1;
    const [items, total] = await this.filtered(query)
      .orderBy('n.createdAt', 'DESC')
      .addOrderBy('n.id', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    const deliveries = await this.deliveriesOf(items.map((item) => item.id));
    const now = this.clock.now();
    return {
      items: items.map((item) => ({
        ...inboxView(item, now),
        userId: item.userId,
        template: item.template,
        templateVersion: item.templateVersion,
        campaignId: item.campaignId,
        deliveries: (deliveries.get(item.id) ?? []).map(deliveryView),
      })),
      total,
      page,
      pageSize,
    };
  }

  async detail(id: string) {
    const notification = await this.get(id);
    const deliveries = await this.deliveries.find({
      where: { notificationId: id },
      order: { createdAt: 'ASC' },
    });
    return {
      ...inboxView(notification, this.clock.now()),
      userId: notification.userId,
      template: notification.template,
      templateVersion: notification.templateVersion,
      eventKey: notification.eventKey,
      campaignId: notification.campaignId,
      deletedAt: notification.deletedAt,
      expiresAt: notification.expiresAt,
      deliveries: deliveries.map(deliveryView),
      events: (await this.journal.forNotification(id)).map((event) => ({
        type: event.type,
        deliveryId: event.deliveryId,
        actorId: event.actorId,
        actorRole: event.actorRole,
        details: event.details,
        occurredAt: event.occurredAt,
      })),
    };
  }

  /** Relance manuelle (MFC-09 §7) : nouvel envoi sur les canaux en échec ou expirés. */
  async resend(id: string, channels: string[] | undefined, actor: NotificationActor) {
    const notification = await this.get(id);
    const user = await this.users.findOneBy({ id: notification.userId });
    const deliveries = await this.deliveries.findBy({ notificationId: id });
    const failed = deliveries.filter((delivery) => RESENDABLE.includes(delivery.status));
    const targets = (channels as ExternalChannel[] | undefined) ?? [
      ...new Set(failed.map((delivery) => delivery.channel)),
    ];
    if (!user || targets.length === 0) throw nothingToResend();
    const preferences = await this.preferences.of(user.id);
    const planned: string[] = [];
    for (const channel of targets) {
      const previous = deliveries.find((delivery) => delivery.channel === channel);
      const destination = previous?.destination ?? destinationOf(user, channel);
      const delivery = await this.engine.plan(
        notification,
        user,
        channel,
        destination,
        preferences,
      );
      planned.push(delivery.id);
    }
    await this.journal.record({
      type: 'RESENT',
      notificationId: id,
      actor,
      details: { channels: targets, deliveryIds: planned },
    });
    return this.detail(id);
  }

  async exportCsv(query: AdminNotificationQueryDto, actor: NotificationActor): Promise<string> {
    const items = await this.filtered(query)
      .orderBy('n.createdAt', 'DESC')
      .take(EXPORT_MAX_ROWS)
      .getMany();
    const deliveries = await this.deliveriesOf(items.map((item) => item.id));
    const rows = items.flatMap((item) =>
      (deliveries.get(item.id) ?? [null]).map((delivery) => [
        item.id,
        item.createdAt,
        item.userId,
        item.template ?? (item.campaignId ? `CAMPAIGN:${item.campaignId}` : ''),
        item.category,
        item.priority,
        delivery?.channel ?? 'IN_APP',
        delivery ? maskDestination(delivery) : null,
        delivery?.status ?? item.status,
        delivery?.attempts ?? 0,
        delivery?.sentAt ?? null,
        delivery?.deliveredAt ?? null,
        delivery?.readAt ?? item.readAt,
        delivery?.lastErrorCode ?? null,
      ]),
    );
    await this.journal.record({ type: 'EXPORTED', actor, details: { rows: rows.length, query } });
    return toCsv(
      [
        'notification',
        'créée le',
        'utilisateur',
        'modèle',
        'catégorie',
        'priorité',
        'canal',
        'destinataire',
        'statut',
        'tentatives',
        'envoyée le',
        'distribuée le',
        'lue le',
        'erreur',
      ],
      rows,
    );
  }

  /** Tableau de délivrabilité par canal (MFC-09F §3, KPI MFC-09). */
  async stats(query: NotificationStatsQueryDto) {
    const builder = this.deliveries
      .createQueryBuilder('d')
      .select('d.channel', 'channel')
      .addSelect('COUNT(*)::int', 'total')
      .addSelect(`COUNT(*) FILTER (WHERE d.status IN ('SENT','DELIVERED','READ'))::int`, 'sent')
      .addSelect(`COUNT(*) FILTER (WHERE d.status IN ('DELIVERED','READ'))::int`, 'delivered')
      .addSelect(`COUNT(*) FILTER (WHERE d.status = 'READ')::int`, 'read')
      .addSelect(`COUNT(*) FILTER (WHERE d.status = 'FAILED')::int`, 'failed')
      .addSelect(`COUNT(*) FILTER (WHERE d.status = 'EXPIRED')::int`, 'expired')
      .addSelect(`COUNT(*) FILTER (WHERE d.status = 'PENDING')::int`, 'pending')
      .addSelect(`COUNT(*) FILTER (WHERE d."fallbackOf" IS NOT NULL)::int`, 'fallbacks')
      .addSelect(
        `COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (d."sentAt" - d."createdAt"))) FILTER (WHERE d."sentAt" IS NOT NULL)), 0)::int`,
        'averageSendSeconds',
      )
      .groupBy('d.channel');
    if (query.from) builder.andWhere('d.createdAt >= :from', { from: new Date(query.from) });
    if (query.to) builder.andWhere('d.createdAt < :to', { to: new Date(query.to) });
    const rows = await builder.getRawMany<Record<string, number | string>>();
    const rate = (part: number, total: number) =>
      total === 0 ? 0 : Math.round((part / total) * 1000) / 10;
    return {
      channels: EXTERNAL_CHANNELS.map((channel) => {
        const row = rows.find((candidate) => candidate.channel === channel);
        const value = (key: string) => Number(row?.[key] ?? 0);
        return {
          channel,
          total: value('total'),
          sent: value('sent'),
          delivered: value('delivered'),
          read: value('read'),
          failed: value('failed'),
          expired: value('expired'),
          pending: value('pending'),
          fallbacks: value('fallbacks'),
          averageSendSeconds: value('averageSendSeconds'),
          deliverabilityRate: rate(value('sent'), value('total')),
          failureRate: rate(value('failed'), value('total')),
        };
      }),
    };
  }

  /** Suppression définitive par l'administration (MFC-09D §9) ; le journal la garde. */
  async hardDelete(id: string, actor: NotificationActor): Promise<void> {
    const { userId } = await this.get(id);
    await this.holds.assertNotHeld(userId);
    await this.inbox.delete({ id });
    await this.journal.record({ type: 'HARD_DELETED', notificationId: id, actor });
  }

  /** Purge selon la politique de rétention (MFC-09F §9, D-063). */
  async purge(actor?: NotificationActor) {
    const days = this.settings.get('notifications.historyRetentionDays');
    const before = new Date(this.clock.now().getTime() - days * DAY_MS);
    const result = await this.inbox
      .createQueryBuilder()
      .delete()
      .where('"createdAt" < :before', { before })
      .andWhere(`"userId" NOT IN (SELECT "objectId" FROM evidence_holds WHERE "liftedAt" IS NULL)`)
      .execute();
    const purged = result.affected ?? 0;
    // Le balayage passe toutes les quelques minutes : il ne trace que ce qu'il efface.
    if (actor || purged) {
      await this.journal.record({ type: 'PURGED', actor, details: { before, purged } });
    }
    return { purged, before };
  }

  private filtered(query: AdminNotificationQueryDto): SelectQueryBuilder<InboxNotification> {
    const builder = this.inbox.createQueryBuilder('n');
    if (query.userId) builder.andWhere('n.userId = :userId', { userId: query.userId });
    if (query.template) builder.andWhere('n.template = :template', { template: query.template });
    if (query.category) builder.andWhere('n.category = :category', { category: query.category });
    if (query.campaignId)
      builder.andWhere('n.campaignId = :campaignId', { campaignId: query.campaignId });
    if (query.from) builder.andWhere('n.createdAt >= :from', { from: new Date(query.from) });
    if (query.to) builder.andWhere('n.createdAt < :to', { to: new Date(query.to) });
    if (query.channel || query.status) {
      const conditions = ['d."notificationId" = n.id'];
      if (query.channel) conditions.push('d.channel = :channel');
      if (query.status) conditions.push('d.status = :status');
      builder.andWhere(
        `EXISTS (SELECT 1 FROM notification_deliveries d WHERE ${conditions.join(' AND ')})`,
        { channel: query.channel, status: query.status },
      );
    }
    return builder;
  }

  private async deliveriesOf(ids: string[]): Promise<Map<string, NotificationDelivery[]>> {
    const map = new Map<string, NotificationDelivery[]>();
    if (ids.length === 0) return map;
    const rows = await this.deliveries.find({
      where: { notificationId: In(ids) },
      order: { createdAt: 'ASC' },
    });
    for (const row of rows)
      map.set(row.notificationId, [...(map.get(row.notificationId) ?? []), row]);
    return map;
  }

  private async get(id: string): Promise<InboxNotification> {
    const notification = await this.inbox.findOneBy({ id });
    if (!notification) throw notificationNotFound();
    return notification;
  }
}
