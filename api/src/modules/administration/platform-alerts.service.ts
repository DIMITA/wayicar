import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ArrayContains, In, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { conflict, notFound } from '../../common/errors/domain-error';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { AdministrationAlertQueryDto, AlertRuleDto, CreateIncidentDto } from './administration.dto';
import { isMetric, metric, METRIC_CODES, MetricCode } from './domain/metrics';
import { AlertRule, PlatformAlert, PlatformAlertStatus } from './entities/platform-alert.entity';
import { MetricsService } from './metrics.service';

const OPEN = [PlatformAlertStatus.Open, PlatformAlertStatus.InProgress];
const WATCHED = METRIC_CODES.filter((code) => metric(code).alert);
const alertNotFound = () => notFound('ALERT_NOT_FOUND', 'Alerte introuvable.');

/** Seuils, alertes et incidents (MFC-13C, MFC-13E, MFC-14 §9). */
@Injectable()
export class PlatformAlertsService implements OnModuleInit {
  constructor(
    @InjectRepository(PlatformAlert) private readonly alerts: Repository<PlatformAlert>,
    @InjectRepository(AlertRule) private readonly rules: Repository<AlertRule>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly metrics: MetricsService,
    private readonly notifications: NotificationService,
    private readonly tasks: PeriodicTasks,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.tasks.register({ name: 'Alertes de la plateforme', run: () => this.watch() });
  }

  async list({ status, severity, page = 1, pageSize = 20 }: AdministrationAlertQueryDto) {
    const [items, total] = await this.alerts.findAndCount({
      where: { ...(status && { status }), ...(severity && { severity }) },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  async listRules() {
    const saved = new Map((await this.rules.find()).map((rule) => [rule.metric, rule]));
    return WATCHED.map((code) => this.ruleView(code, saved.get(code)));
  }

  async changeRule(actorId: string, code: string, dto: AlertRuleDto) {
    if (!isMetric(code) || !WATCHED.includes(code)) {
      throw notFound('ALERT_RULE_NOT_FOUND', 'Cet indicateur n’a pas d’alerte.');
    }
    return this.ruleView(
      code,
      await this.rules.save(this.rules.create({ metric: code, ...dto, updatedBy: actorId })),
    );
  }

  openIncident(actorId: string, { title, severity }: CreateIncidentDto) {
    return this.alerts.save(
      this.alerts.create({
        title,
        severity,
        metric: null,
        openedBy: actorId,
        assignedTo: actorId,
        status: PlatformAlertStatus.InProgress,
      }),
    );
  }

  assign(actorId: string, id: string) {
    return this.move(id, { status: PlatformAlertStatus.InProgress, assignedTo: actorId });
  }

  close(actorId: string, id: string, conclusion: string) {
    return this.move(id, {
      status: PlatformAlertStatus.Closed,
      conclusion,
      closedBy: actorId,
      closedAt: this.clock.now(),
    });
  }

  private async move(id: string, changes: Partial<PlatformAlert>): Promise<PlatformAlert> {
    const { affected } = await this.alerts.update({ id, status: In(OPEN) }, changes);
    const alert = await this.alerts.findOneBy({ id });
    if (!alert) throw alertNotFound();
    if (!affected) throw conflict('ALERT_CLOSED', 'Cette alerte est déjà close.');
    return alert;
  }

  private async watch(): Promise<void> {
    for (const rule of await this.listRules()) {
      const value = rule.enabled ? await this.metrics.value(rule.metric) : 0;
      const current = await this.alerts.findOneBy({ metric: rule.metric, status: In(OPEN) });
      if (value > rule.threshold && rule.enabled) {
        await (current ? this.raise(current, value) : this.open(rule, value));
      } else if (current?.status === PlatformAlertStatus.Open) {
        await this.alerts.update(
          { id: current.id, status: PlatformAlertStatus.Open },
          { status: PlatformAlertStatus.Resolved, closedAt: this.clock.now() },
        );
      }
    }
  }

  private async raise(alert: PlatformAlert, value: number): Promise<void> {
    if (value > (alert.value ?? 0)) await this.alerts.update({ id: alert.id }, { value });
  }

  private async open(rule: ReturnType<typeof this.ruleView>, value: number): Promise<void> {
    const inserted = await this.alerts
      .createQueryBuilder()
      .insert()
      .values({
        metric: rule.metric,
        title: rule.label,
        severity: rule.severity,
        threshold: rule.threshold,
        status: PlatformAlertStatus.Open,
        value,
      })
      .orIgnore()
      .returning('id')
      .execute();
    const [row] = inserted.raw as { id: string }[];
    if (!row) return;
    const admins = await this.users.findBy({
      status: UserStatus.Active,
      roles: ArrayContains([UserRole.Admin]),
    });
    for (const { id: userId } of admins) {
      await this.notifications.notify({
        userId,
        template: NotificationTemplate.PlatformAlertOpened,
        params: { indicator: rule.label, value: `${value}${rule.unit && ` ${rule.unit}`}` },
        eventKey: `platform-alert:${row.id}:${userId}`,
      });
    }
  }

  private ruleView(code: MetricCode, saved?: AlertRule) {
    const { label, unit, alert } = metric(code);
    return {
      metric: code,
      label,
      unit,
      threshold: saved?.threshold ?? alert!.threshold,
      severity: saved?.severity ?? alert!.severity,
      enabled: saved?.enabled ?? true,
      defaultThreshold: alert!.threshold,
    };
  }
}
