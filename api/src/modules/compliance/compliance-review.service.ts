import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, FindOptionsWhere, Not, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { toCsv } from '../../common/csv/csv';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { AccountStatusService } from '../users/account-status.service';
import { User, UserStatus } from '../users/entities/user.entity';
import {
  alertDecisionRequired,
  alertNotFound,
  alertTransitionForbidden,
} from './compliance.errors';
import { AlertStatus, AlertTransitionError, moveAlert } from './domain/alert-status';
import {
  AlertDecision,
  ComplianceAlert,
  ComplianceAlertEvent,
} from './entities/compliance-alert.entity';

export interface AlertMove {
  status: AlertStatus;
  note: string;
  decision?: AlertDecision;
}

const MAX_EXPORT_ROWS = 5_000;

/** Traitement des alertes par l'équipe (MFC-06H §5, §9) : chaque décision est historisée. */
@Injectable()
export class ComplianceReviewService {
  constructor(
    @InjectRepository(ComplianceAlert) private readonly alerts: Repository<ComplianceAlert>,
    @InjectRepository(ComplianceAlertEvent)
    private readonly events: Repository<ComplianceAlertEvent>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly accounts: AccountStatusService,
    private readonly notifications: NotificationService,
    private readonly clock: Clock,
  ) {}

  /** Ce que voit l'utilisateur : son statut, jamais les signaux qui l'ont déclenché. */
  async statusOf(userId: string) {
    const alert = await this.alerts.findOneBy({ userId, status: Not(AlertStatus.Closed) });
    const visible = alert && alert.status !== AlertStatus.UnderWatch;
    return { status: visible ? alert.status : 'NONE' };
  }

  async list(where: FindOptionsWhere<ComplianceAlert>, page: number, pageSize: number) {
    const [items, total] = await this.alerts.findAndCount({
      where,
      order: { score: 'DESC', createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  async detail(id: string) {
    const alert = await this.get(id);
    const history = await this.events.find({
      where: { alertId: id },
      order: { occurredAt: 'ASC' },
    });
    return { ...alert, history };
  }

  async assign(actorId: string, id: string): Promise<ComplianceAlert> {
    await this.get(id);
    await this.alerts.update({ id }, { assignedTo: actorId });
    await this.log(id, actorId, 'ASSIGNED', null);
    return this.get(id);
  }

  async move(actorId: string, id: string, move: AlertMove, client: ClientContext) {
    const alert = await this.get(id);
    const { status, note, decision } = move;
    this.assertMove(alert.status, move);
    const closing = status === AlertStatus.Closed;
    const claimed = await this.alerts.update(
      { id, status: alert.status },
      {
        status,
        assignedTo: alert.assignedTo ?? actorId,
        ...(closing && { decision, closedAt: this.clock.now() }),
      },
    );
    if (claimed.affected !== 1) throw alertTransitionForbidden();
    await this.log(id, actorId, status, note, decision && { decision });
    await this.applyToAccount(actorId, alert.userId, move, client);
    await this.notify(alert.userId, move);
    return this.detail(id);
  }

  /** Indicateurs de MFC-06H §13. */
  async summary() {
    const [row] = await this.alerts.manager.query<Record<string, string | number | null>[]>(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status <> 'CLOSED')::int AS open,
              COUNT(*) FILTER (WHERE status = 'ACCOUNT_SUSPENDED')::int AS suspended,
              COUNT(*) FILTER (WHERE decision = 'CLEARED')::int AS "falsePositives",
              COUNT(*) FILTER (WHERE status = 'CLOSED')::int AS closed,
              AVG(EXTRACT(EPOCH FROM ("closedAt" - "createdAt")) / 3600)::float AS "averageHours",
              COALESCE(SUM("blockedAmount"), 0) AS "blockedAmount"
         FROM compliance_alerts`,
    );
    const closed = Number(row.closed);
    return {
      total: row.total,
      open: row.open,
      suspendedAccounts: row.suspended,
      falsePositiveRate: closed ? Number(row.falsePositives) / closed : 0,
      averageHandlingHours: row.averageHours,
      blockedAmount: Number(row.blockedAmount),
    };
  }

  async report(from: Date, to: Date): Promise<string> {
    const alerts = await this.alerts.find({
      where: { createdAt: Between(from, to) },
      order: { createdAt: 'ASC' },
      take: MAX_EXPORT_ROWS,
    });
    const columns = [
      'Alerte',
      'Utilisateur',
      'Créée le',
      'Statut',
      'Score',
      'Signaux',
      'Opération',
      'Montant bloqué',
      'Décision',
      'Close le',
    ];
    return toCsv(
      columns,
      alerts.map((alert) => [
        alert.id,
        alert.userId,
        alert.createdAt,
        alert.status,
        alert.score,
        alert.signals.join(' '),
        alert.operation,
        alert.blockedAmount,
        alert.decision,
        alert.closedAt,
      ]),
    );
  }

  private assertMove(from: AlertStatus, { status, decision }: AlertMove): void {
    try {
      moveAlert(from, status);
    } catch (error) {
      if (error instanceof AlertTransitionError) throw alertTransitionForbidden();
      throw error;
    }
    if (status === AlertStatus.Closed && !decision) throw alertDecisionRequired();
  }

  private async applyToAccount(
    actorId: string,
    userId: string,
    { status, decision, note }: AlertMove,
    client: ClientContext,
  ): Promise<void> {
    const { status: account } = await this.users.findOneByOrFail({ id: userId });
    const suspended = account === UserStatus.Suspended;
    if (status === AlertStatus.AccountSuspended && !suspended) {
      await this.accounts.suspend(actorId, userId, note, null, client);
    }
    if (decision === AlertDecision.Cleared && suspended) {
      await this.accounts.reactivate(actorId, userId, note, client);
    }
  }

  private async notify(userId: string, { status, note, decision }: AlertMove): Promise<void> {
    if (status === AlertStatus.ActionRequired) {
      await this.notifications.notify({
        userId,
        template: NotificationTemplate.ComplianceDocumentsRequired,
        params: { request: note },
      });
    }
    if (decision === AlertDecision.Cleared) {
      await this.notifications.notify({
        userId,
        template: NotificationTemplate.ComplianceCleared,
      });
    }
  }

  private async log(
    alertId: string,
    actorId: string,
    action: string,
    note: string | null,
    details: Record<string, unknown> = {},
  ): Promise<void> {
    await this.events.insert({
      alertId,
      actorId,
      action,
      note,
      details: details as object,
      occurredAt: this.clock.now(),
    });
  }

  private async get(id: string): Promise<ComplianceAlert> {
    const alert = await this.alerts.findOneBy({ id });
    if (!alert) throw alertNotFound();
    return alert;
  }
}
