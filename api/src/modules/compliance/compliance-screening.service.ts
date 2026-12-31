import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, MoreThan, Not, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { formatXof } from '../../common/money/xof';
import { countryOfPhone } from '../../common/phone/phone-number';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { User } from '../users/entities/user.entity';
import { operationOnHold } from './compliance.errors';
import { AlertStatus } from './domain/alert-status';
import { assessRisk, RiskAssessment, RiskLevel, RiskRules, RiskSignal } from './domain/risk';
import {
  AlertDecision,
  ComplianceAlert,
  ComplianceAlertEvent,
  ScreenedOperation,
} from './entities/compliance-alert.entity';
import { RiskFactsService } from './risk-facts.service';

const HOUR_MS = 3_600_000;
const HOLDING = [AlertStatus.ActionRequired, AlertStatus.AccountSuspended];

export interface ScreeningRequest {
  userId: string;
  operation: ScreenedOperation;
  amount: number;
}

/** Moteur de risque (MFC-06H §5) : note l'opération avant qu'elle parte, alerte, bloque. */
@Injectable()
export class ComplianceScreening {
  constructor(
    @InjectRepository(ComplianceAlert) private readonly alerts: Repository<ComplianceAlert>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly facts: RiskFactsService,
    private readonly notifications: NotificationService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Lève COMPLIANCE_HOLD si l'opération doit attendre une décision humaine. */
  async screen(request: ScreeningRequest): Promise<void> {
    const { held, firstHold } = await this.evaluate(request);
    if (!held) return;
    if (firstHold) await this.notifyHold(request);
    throw operationOnHold();
  }

  /**
   * Versement au propriétaire (D-099) : refusé tant que le risque n'est pas levé. Le balayage le
   * repropose sans cesse : un refus déjà enregistré n'alourdit pas l'alerte.
   */
  async refusesPayout(ownerId: string, amount: number, alreadyRefused: boolean): Promise<boolean> {
    const pending = { userId: ownerId, status: Not(AlertStatus.Closed) };
    if (alreadyRefused && (await this.alerts.existsBy(pending))) return true;
    const operation = ScreenedOperation.OwnerPayout;
    return (await this.evaluate({ userId: ownerId, operation, amount })).held;
  }

  private async evaluate(
    request: ScreeningRequest,
  ): Promise<{ held: boolean; firstHold: boolean }> {
    const user = await this.users.findOneByOrFail({ id: request.userId });
    const facts = await this.facts.collect(user, request.operation, request.amount);
    const assessment = assessRisk(facts, this.rules(user.phone));
    const cleared = await this.recentlyCleared(user.id, assessment);
    const critical = assessment.level === RiskLevel.Critical && !cleared;
    return this.alerts.manager.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`compliance:${user.id}`]);
      const open = await manager.findOneBy(ComplianceAlert, {
        userId: user.id,
        status: Not(AlertStatus.Closed),
      });
      const held = critical || (open !== null && HOLDING.includes(open.status));
      const raised = assessment.level !== RiskLevel.None && !cleared;
      if (raised || held) await this.record(manager, open, request, assessment, held);
      return { held, firstHold: !open?.blockedAmount };
    });
  }

  private async record(
    manager: EntityManager,
    open: ComplianceAlert | null,
    { userId, operation, amount }: ScreeningRequest,
    { score, level, signals }: RiskAssessment,
    blocked: boolean,
  ): Promise<void> {
    const worse = !open || score > open.score;
    const alert = await manager.save(
      manager.create(ComplianceAlert, {
        ...(open ?? { userId, status: AlertStatus.UnderWatch, blockedAmount: 0 }),
        ...(worse && { score, level, operation }),
        signals: [...new Set([...(open?.signals ?? []), ...signals])],
        blockedAmount: (open?.blockedAmount ?? 0) + (blocked ? amount : 0),
      }),
    );
    await manager.insert(ComplianceAlertEvent, {
      alertId: alert.id,
      actorId: null,
      action: blocked ? 'OPERATION_BLOCKED' : 'SIGNAL_RAISED',
      note: null,
      details: { operation, amount, score, signals },
      occurredAt: this.clock.now(),
    });
  }

  /** Un faux positif vient d'être levé : l'utilisateur peut refaire son opération. */
  private async recentlyCleared(userId: string, { signals }: RiskAssessment): Promise<boolean> {
    if (!signals.length || signals.includes(RiskSignal.Sanctioned)) return false;
    const since = this.clock.now().getTime() - this.settings.get('risk.clearanceHours') * HOUR_MS;
    return this.alerts.existsBy({
      userId,
      decision: AlertDecision.Cleared,
      closedAt: MoreThan(new Date(since)),
    });
  }

  /** Seuils du pays du téléphone, sinon seuils généraux. */
  private rules(phone: string | null): RiskRules {
    const { settings } = this;
    const country = phone ? countryOfPhone(phone) : null;
    const amount = (key: 'risk.unusualAmount' | 'risk.dailyAmount') =>
      (country && settings.get(`${key}ByCountry`)[country]) || settings.get(key);
    return {
      unusualAmount: amount('risk.unusualAmount'),
      dailyAmount: amount('risk.dailyAmount'),
      failedPaymentsPerDay: settings.get('risk.failedPaymentsPerDay'),
      newAccountDays: settings.get('risk.newAccountDays'),
      sharedIpAccounts: settings.get('risk.sharedIpAccounts'),
      sharedDeviceAccounts: settings.get('risk.sharedDeviceAccounts'),
      fastWithdrawalHours: settings.get('risk.fastWithdrawalHours'),
      alertScore: settings.get('risk.alertScore'),
      blockScore: settings.get('risk.blockScore'),
    };
  }

  private notifyHold({ userId, amount }: ScreeningRequest): Promise<void> {
    return this.notifications.notify({
      userId,
      template: NotificationTemplate.ComplianceOnHold,
      params: { amount: formatXof(amount) },
    });
  }
}
