import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  In,
  IsNull,
  LessThanOrEqual,
  MoreThan,
  Not,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { Clock } from '../common/clock/clock';
import { User, UserRole, UserStatus } from '../modules/users/entities/user.entity';
import { SettingsService } from '../settings/settings.service';
import {
  approve,
  assertCampaignContent,
  assertEditable,
  cancel,
  CampaignStatus,
  CampaignType,
  complete,
  fingerprintOf,
  resume,
  start,
  submit,
  suspend,
} from './domain/campaign';
import { fitText } from './domain/delivery';
import {
  ExternalChannel,
  NotificationCategory,
  NotificationPriority,
  TemplateRule,
} from './domain/notification-catalog';
import { InboxNotification } from './entities/inbox-notification.entity';
import { NotificationCampaign } from './entities/notification-campaign.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { NotificationEventType } from './entities/notification-event.entity';
import { NotificationEngine } from './notification-engine';
import { NotificationActor, NotificationJournal } from './notification-journal';
import { NotificationService } from './notification.service';
import { CampaignDto, UpdateCampaignDto } from './notifications.dto';
import {
  applyNotificationRule,
  campaignDuplicate,
  campaignNotFound,
  campaignTooLong,
  campaignTypeNotAllowed,
} from './notifications.errors';
import { NotificationJob, NotificationScheduler } from './ports/notification-scheduler';
import { NotificationTemplate as T, fillTemplate } from './templates';

const HOUR_MS = 3_600_000;
const SELF_SERVICE = [UserRole.Driver, UserRole.Owner];

const RULES: Record<CampaignType, TemplateRule> = {
  [CampaignType.Administrative]: {
    category: NotificationCategory.Service,
    priority: NotificationPriority.Normal,
  },
  [CampaignType.Security]: {
    category: NotificationCategory.Security,
    priority: NotificationPriority.Critical,
  },
  [CampaignType.Marketing]: {
    category: NotificationCategory.Marketing,
    priority: NotificationPriority.Low,
  },
};

/** Types que le support ne crée pas (MFC-09E §9). */
const ADMIN_ONLY = [CampaignType.Security, CampaignType.Marketing];

export interface CampaignActor extends NotificationActor {
  id: string;
  roles: UserRole[];
}

/** Campagnes et messages administratifs (MFC-09E), segmentation simple. */
@Injectable()
export class CampaignsService {
  private readonly logger = new Logger('Campaigns');

  constructor(
    @InjectRepository(NotificationCampaign)
    private readonly campaigns: Repository<NotificationCampaign>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(InboxNotification) private readonly inbox: Repository<InboxNotification>,
    @InjectRepository(NotificationDelivery)
    private readonly deliveries: Repository<NotificationDelivery>,
    private readonly engine: NotificationEngine,
    private readonly notifications: NotificationService,
    private readonly scheduler: NotificationScheduler,
    private readonly journal: NotificationJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async create(dto: CampaignDto, actor: CampaignActor) {
    if (ADMIN_ONLY.includes(dto.type) && !actor.roles.includes(UserRole.Admin)) {
      throw campaignTypeNotAllowed();
    }
    this.assertContent(dto.title, dto.body);
    const now = this.clock.now();
    const segment = dto.segment ?? {};
    const campaign = await this.campaigns.save(
      this.campaigns.create({
        type: dto.type,
        title: dto.title,
        body: dto.body.trim(),
        channels: dto.channels as ExternalChannel[],
        segment,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
        fingerprint: fingerprintOf(dto.type, dto.title, dto.body, segment),
        authorId: actor.id,
        createdAt: now,
        updatedAt: now,
      }),
    );
    await this.log('CAMPAIGN_CREATED', campaign, actor);
    return this.view(campaign);
  }

  async update(id: string, dto: UpdateCampaignDto, actor: CampaignActor) {
    const campaign = await this.get(id);
    applyNotificationRule(() => assertEditable(campaign.status));
    const next = {
      ...campaign,
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.body !== undefined ? { body: dto.body.trim() } : {}),
      ...(dto.channels ? { channels: dto.channels as ExternalChannel[] } : {}),
      ...(dto.segment ? { segment: dto.segment } : {}),
      ...(dto.scheduledAt !== undefined
        ? { scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null }
        : {}),
    };
    this.assertContent(next.title, next.body);
    next.fingerprint = fingerprintOf(next.type, next.title, next.body, next.segment);
    next.updatedAt = this.clock.now();
    const saved = await this.campaigns.save(next);
    await this.log('CAMPAIGN_UPDATED', saved, actor);
    return this.view(saved);
  }

  async list() {
    const campaigns = await this.campaigns.find({ order: { createdAt: 'DESC' }, take: 100 });
    return { items: await Promise.all(campaigns.map((campaign) => this.view(campaign))) };
  }

  async detail(id: string) {
    const campaign = await this.get(id);
    return {
      ...(await this.view(campaign)),
      events: (await this.journal.forCampaign(id)).map((event) => ({
        type: event.type,
        actorId: event.actorId,
        actorRole: event.actorRole,
        details: event.details,
        occurredAt: event.occurredAt,
      })),
    };
  }

  /** Prévisualisation fidèle par canal (MFC-09E §3, §12). */
  async preview(id: string, actor: CampaignActor) {
    const campaign = await this.get(id);
    const author = await this.users.findOneBy({ id: actor.id });
    const params = { firstName: author?.firstName ?? 'Awa' };
    const title = fillTemplate(campaign.title, params);
    const body = fillTemplate(campaign.body, params);
    return {
      recipients: await this.segmentOf(campaign).getCount(),
      channels: campaign.channels,
      inApp: { title, body },
      push: {
        title: fitText(title, this.settings.get('notifications.pushTitleMaxLength')),
        body: fitText(body, this.settings.get('notifications.pushBodyMaxLength')),
      },
      sms: fitText(body, this.settings.get('notifications.smsMaxLength')),
      email: { subject: title, text: body },
    };
  }

  /** Envoi de test à l'auteur seul, hors rapport. */
  async sendTest(id: string, actor: CampaignActor) {
    const campaign = await this.get(id);
    const author = await this.users.findOneBy({ id: actor.id });
    const params = { firstName: author?.firstName ?? '' };
    const result = await this.engine.dispatch({
      userId: actor.id,
      rule: RULES[campaign.type],
      title: `[Test] ${fillTemplate(campaign.title, params)}`,
      body: fillTemplate(campaign.body, params),
      channels: campaign.channels,
      link: { type: 'CAMPAIGN', id: campaign.id },
    });
    await this.log('CAMPAIGN_TEST_SENT', campaign, actor, { channels: result.channels });
    return { sent: result.notificationId !== null, channels: result.channels };
  }

  async submit(id: string, confirmDuplicate: boolean, actor: CampaignActor) {
    const campaign = await this.get(id);
    const recipients = await this.segmentOf(campaign).getCount();
    const status = applyNotificationRule(() =>
      submit(
        campaign.status,
        recipients,
        this.settings.get('notifications.campaignApprovalThreshold'),
      ),
    );
    if (!confirmDuplicate) await this.assertNotDuplicate(campaign);
    const saved = await this.save(campaign, { status, recipientsCount: recipients });
    await this.log('CAMPAIGN_SUBMITTED', saved, actor, { recipients, status, confirmDuplicate });
    if (status === CampaignStatus.PendingApproval) await this.askApproval(saved, actor);
    else await this.planRun(saved);
    return this.view(await this.get(id));
  }

  async approve(id: string, actor: CampaignActor) {
    const campaign = await this.get(id);
    const status = applyNotificationRule(() => approve(campaign, actor.id));
    const saved = await this.save(campaign, {
      status,
      approvedBy: actor.id,
      approvedAt: this.clock.now(),
    });
    await this.log('CAMPAIGN_APPROVED', saved, actor);
    await this.planRun(saved);
    return this.view(await this.get(id));
  }

  async suspend(id: string, actor: NotificationActor, reason?: string) {
    const campaign = await this.get(id);
    const status = applyNotificationRule(() => suspend(campaign.status));
    const saved = await this.save(campaign, { status, statusReason: reason ?? null });
    await this.log('CAMPAIGN_SUSPENDED', saved, actor, { reason: reason ?? null });
    return this.view(saved);
  }

  async resume(id: string, actor: NotificationActor) {
    const campaign = await this.get(id);
    const status = applyNotificationRule(() => resume(campaign));
    const saved = await this.save(campaign, { status, statusReason: null });
    await this.log('CAMPAIGN_RESUMED', saved, actor);
    await this.planRun(saved);
    return this.view(await this.get(id));
  }

  async cancel(id: string, actor: NotificationActor, reason?: string) {
    const campaign = await this.get(id);
    const status = applyNotificationRule(() => cancel(campaign.status));
    const saved = await this.save(campaign, {
      status,
      cancelledAt: this.clock.now(),
      statusReason: reason ?? null,
    });
    await this.log('CAMPAIGN_CANCELLED', saved, actor, { reason: reason ?? null });
    return this.view(saved);
  }

  /**
   * Diffusion par lots, reprise au dernier destinataire traité. Chaque destinataire est notifié
   * une seule fois (clé d'événement) : rejouer un lot après incident ne double rien.
   */
  async run(id: string): Promise<void> {
    let campaign = await this.campaigns.findOneBy({ id });
    if (!campaign) return;
    const now = this.clock.now();
    if (campaign.status === CampaignStatus.Scheduled) {
      if (campaign.scheduledAt && campaign.scheduledAt > now) return;
      campaign = await this.save(campaign, {
        status: start(campaign.status),
        startedAt: now,
        recipientsCount: await this.segmentOf(campaign).getCount(),
      });
      await this.log('CAMPAIGN_STARTED', campaign, null);
    }
    if (campaign.status !== CampaignStatus.Running) return;
    const batch = await this.nextBatch(campaign);
    for (const user of batch) await this.deliverTo(campaign, user);
    const last = batch.at(-1);
    if (last) {
      const moved = await this.campaigns.update(
        { id, status: CampaignStatus.Running, cursor: campaign.cursor ?? IsNull() },
        {
          cursor: last.id,
          processedCount: campaign.processedCount + batch.length,
          updatedAt: this.clock.now(),
        },
      );
      if (!moved.affected) return;
    }
    const current = await this.get(id);
    if (await this.failureAlert(current)) return;
    if (batch.length === this.settings.get('notifications.campaignBatchSize')) {
      await this.scheduler.schedule({
        job: NotificationJob.RunCampaign,
        targetId: id,
        runAt: this.clock.now(),
      });
      return;
    }
    await this.finish(current);
  }

  /** Campagnes dues ou interrompues (balayage). */
  async sweep(): Promise<number> {
    const now = this.clock.now();
    const due = await this.campaigns.find({
      where: [
        { status: CampaignStatus.Scheduled, scheduledAt: IsNull() },
        { status: CampaignStatus.Scheduled, scheduledAt: LessThanOrEqual(now) },
        { status: CampaignStatus.Running },
      ],
      select: { id: true },
    });
    for (const { id } of due) await this.run(id);
    return due.length;
  }

  private async deliverTo(campaign: NotificationCampaign, user: User): Promise<void> {
    const params = { firstName: user.firstName };
    try {
      await this.engine.dispatch(
        {
          userId: user.id,
          rule: RULES[campaign.type],
          title: fillTemplate(campaign.title, params),
          body: fillTemplate(campaign.body, params),
          channels: campaign.channels,
          campaignId: campaign.id,
          eventKey: `campaign:${campaign.id}`,
          link: { type: 'CAMPAIGN', id: campaign.id },
        },
        user,
      );
    } catch (error) {
      this.logger.error(`Campagne ${campaign.id}, destinataire ${user.id} : ${String(error)}`);
    }
  }

  private nextBatch(campaign: NotificationCampaign): Promise<User[]> {
    const builder = this.segmentOf(campaign).orderBy('u.id', 'ASC');
    if (campaign.cursor) builder.andWhere('u.id > :cursor', { cursor: campaign.cursor });
    return builder.take(this.settings.get('notifications.campaignBatchSize')).getMany();
  }

  /**
   * Taux d'échec anormal : suspension et alerte de l'auteur (MFC-09E §11). Un envoi en attente
   * de relance compte comme un échec : la panne est en cours.
   */
  private async failureAlert(campaign: NotificationCampaign): Promise<boolean> {
    if (campaign.status !== CampaignStatus.Running) return true;
    const counts = await this.counts(campaign.id);
    const failed = counts.failed + counts.retrying;
    const attempted = counts.sent + failed;
    const alert =
      attempted >= this.settings.get('notifications.campaignFailureAlertMinimum') &&
      failed / attempted >= this.settings.get('notifications.campaignFailureAlertRate');
    if (!alert) return false;
    const saved = await this.save(campaign, {
      status: suspend(campaign.status),
      statusReason: 'Taux d’échec anormal',
    });
    await this.log('CAMPAIGN_SUSPENDED', saved, null, {
      reason: 'FAILURE_RATE',
      attempted,
      failed,
    });
    await this.notifications.notify({
      userId: campaign.authorId,
      template: T.CampaignFailureAlert,
      params: { title: campaign.title, failed: String(failed), sent: String(attempted) },
      link: { type: 'CAMPAIGN', id: campaign.id },
    });
    return true;
  }

  private async finish(campaign: NotificationCampaign): Promise<void> {
    const saved = await this.save(campaign, {
      status: complete(campaign.status),
      completedAt: this.clock.now(),
    });
    const report = await this.report(saved);
    await this.log('CAMPAIGN_COMPLETED', saved, null, report);
    await this.notifications.notify({
      userId: campaign.authorId,
      template: T.CampaignCompleted,
      params: {
        title: campaign.title,
        recipients: String(report.notified),
        failed: String(report.failed),
      },
      link: { type: 'CAMPAIGN', id: campaign.id },
    });
  }

  private async askApproval(campaign: NotificationCampaign, actor: CampaignActor) {
    const author = await this.users.findOneBy({ id: actor.id });
    const admins = await this.users
      .createQueryBuilder('u')
      .where(':role = ANY(u.roles)', { role: UserRole.Admin })
      .andWhere('u.status = :status', { status: UserStatus.Active })
      .andWhere('u.id <> :author', { author: actor.id })
      .getMany();
    for (const admin of admins) {
      await this.notifications.notify({
        userId: admin.id,
        template: T.CampaignApprovalRequired,
        params: {
          title: campaign.title,
          author: author ? `${author.firstName} ${author.lastName}` : 'un membre de l’équipe',
          recipients: String(campaign.recipientsCount),
        },
        link: { type: 'CAMPAIGN', id: campaign.id },
      });
    }
  }

  private async assertNotDuplicate(campaign: NotificationCampaign): Promise<void> {
    const since = new Date(
      this.clock.now().getTime() -
        this.settings.get('notifications.campaignDuplicateWindowHours') * HOUR_MS,
    );
    const duplicate = await this.campaigns.findOneBy({
      fingerprint: campaign.fingerprint,
      id: Not(campaign.id),
      status: Not(In([CampaignStatus.Draft, CampaignStatus.Cancelled])),
      createdAt: MoreThan(since),
    });
    if (duplicate) throw campaignDuplicate(duplicate.id);
  }

  private async planRun(campaign: NotificationCampaign): Promise<void> {
    if (
      campaign.status !== CampaignStatus.Scheduled &&
      campaign.status !== CampaignStatus.Running
    ) {
      return;
    }
    const now = this.clock.now();
    const runAt = campaign.scheduledAt && campaign.scheduledAt > now ? campaign.scheduledAt : now;
    await this.scheduler.schedule({
      job: NotificationJob.RunCampaign,
      targetId: campaign.id,
      runAt,
    });
  }

  /** Utilisateurs actifs du segment, sans doublon (RM-05) ; l'équipe interne n'est pas ciblée. */
  private segmentOf({
    segment,
    type,
  }: Pick<NotificationCampaign, 'segment' | 'type'>): SelectQueryBuilder<User> {
    const roles = segment.roles?.length ? segment.roles : SELF_SERVICE;
    const builder = this.users
      .createQueryBuilder('u')
      .where('u.status = :status', { status: UserStatus.Active })
      .andWhere('u.roles && CAST(:roles AS user_role[])', { roles })
      .andWhere('NOT (u.roles && CAST(:staff AS user_role[]))', {
        staff: [UserRole.Admin, UserRole.Support],
      });
    // RM-01, CMP-004 : sans consentement enregistré, pas de marketing. Relu à chaque lot.
    if (type === CampaignType.Marketing) {
      builder.andWhere(
        `EXISTS (SELECT 1 FROM notification_preferences p
                  WHERE p."userId" = u.id AND p.categories->>'MARKETING' = 'true')`,
      );
    }
    if (segment.cities?.length) {
      builder.andWhere('lower(u.city) = ANY(:cities)', {
        cities: segment.cities.map((city) => city.trim().toLowerCase()),
      });
    }
    if (segment.kycStatuses?.length) {
      builder.andWhere('u.kycStatus = ANY(:kyc)', { kyc: segment.kycStatuses });
    }
    return builder;
  }

  private async counts(campaignId: string) {
    const rows = await this.deliveries
      .createQueryBuilder('d')
      .innerJoin(InboxNotification, 'n', 'n.id = d."notificationId"')
      .select('d.channel', 'channel')
      .addSelect('d.status', 'status')
      .addSelect('COUNT(*)::int', 'count')
      .addSelect('COUNT(*) FILTER (WHERE d."lastErrorCode" IS NOT NULL)::int', 'errored')
      .where('n.campaignId = :campaignId', { campaignId })
      .groupBy('d.channel')
      .addGroupBy('d.status')
      .getRawMany<{ channel: string; status: string; count: number; errored: number }>();
    const sum = (statuses: string[]) =>
      rows
        .filter((row) => statuses.includes(row.status))
        .reduce((total, row) => total + Number(row.count), 0);
    const retrying = rows
      .filter((row) => row.status === 'PENDING')
      .reduce((total, row) => total + Number(row.errored), 0);
    return {
      rows,
      retrying,
      sent: sum(['SENT', 'DELIVERED', 'READ']),
      failed: sum(['FAILED', 'EXPIRED']),
      pending: sum(['PENDING']),
    };
  }

  /** Rapport de diffusion (CA-06). */
  private async report(campaign: NotificationCampaign) {
    const { rows, sent, failed, pending } = await this.counts(campaign.id);
    const notified = await this.inbox.countBy({ campaignId: campaign.id });
    const read = await this.inbox.countBy({ campaignId: campaign.id, readAt: Not(IsNull()) });
    const channels = campaign.channels.map((channel) => {
      const of = (statuses: string[]) =>
        rows
          .filter((row) => row.channel === String(channel) && statuses.includes(row.status))
          .reduce((total, row) => total + Number(row.count), 0);
      return {
        channel,
        sent: of(['SENT', 'DELIVERED', 'READ']),
        delivered: of(['DELIVERED', 'READ']),
        failed: of(['FAILED', 'EXPIRED']),
        pending: of(['PENDING']),
      };
    });
    return { targeted: campaign.recipientsCount, notified, read, sent, failed, pending, channels };
  }

  private async view(campaign: NotificationCampaign) {
    return {
      id: campaign.id,
      type: campaign.type,
      status: campaign.status,
      statusReason: campaign.statusReason,
      title: campaign.title,
      body: campaign.body,
      channels: campaign.channels,
      segment: campaign.segment,
      scheduledAt: campaign.scheduledAt,
      authorId: campaign.authorId,
      approvedBy: campaign.approvedBy,
      approvedAt: campaign.approvedAt,
      createdAt: campaign.createdAt,
      startedAt: campaign.startedAt,
      completedAt: campaign.completedAt,
      cancelledAt: campaign.cancelledAt,
      processedCount: campaign.processedCount,
      report: await this.report(campaign),
    };
  }

  private assertContent(title: string, body: string): void {
    applyNotificationRule(() => assertCampaignContent(title, body));
    const max = this.settings.get('notifications.campaignBodyMaxLength');
    if (body.trim().length > max) throw campaignTooLong(max);
  }

  private async save(campaign: NotificationCampaign, changes: Partial<NotificationCampaign>) {
    return this.campaigns.save({ ...campaign, ...changes, updatedAt: this.clock.now() });
  }

  private log(
    type: NotificationEventType,
    campaign: NotificationCampaign,
    actor: NotificationActor | null,
    details: Record<string, unknown> = {},
  ) {
    return this.journal.record({
      type,
      campaignId: campaign.id,
      actor: actor ? { id: actor.id, role: actor.role } : undefined,
      details: { status: campaign.status, ...details },
    });
  }

  private async get(id: string): Promise<NotificationCampaign> {
    const campaign = await this.campaigns.findOneBy({ id });
    if (!campaign) throw campaignNotFound();
    return campaign;
  }
}
