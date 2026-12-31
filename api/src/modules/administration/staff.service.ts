import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { conflict, forbidden, notFound } from '../../common/errors/domain-error';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { SessionRevocationReason } from '../auth/entities/session.entity';
import { MfaService } from '../auth/mfa.service';
import { SessionService } from '../auth/session.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { ApprovalContext, ApprovalsService } from './approvals.service';
import { ApprovalType } from './entities/approval.entity';

export const STAFF_ROLES = [UserRole.Admin, UserRole.Support] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

const ROLE_LABELS: Record<StaffRole, string> = {
  [UserRole.Admin]: 'administrateur',
  [UserRole.Support]: 'support',
};
const SYSTEM: ClientContext = { ip: null, userAgent: 'wayicar' };

export interface StaffRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: UserRole[];
  status: UserStatus;
  mfaEnabled: boolean;
  lastActiveAt: Date | null;
}

/** Comptes de l'équipe (MFC-13A) : rôles, double authentification, comptes inactifs. */
@Injectable()
export class StaffService implements OnModuleInit {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly approvals: ApprovalsService,
    private readonly mfa: MfaService,
    private readonly sessions: SessionService,
    private readonly securityEvents: SecurityEventsService,
    private readonly notifications: NotificationService,
    private readonly settings: SettingsService,
    private readonly tasks: PeriodicTasks,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.approvals.register(ApprovalType.GrantStaffRole, ({ userId, role }, context) =>
      this.applyGrant(userId as string, role as StaffRole, context),
    );
    this.approvals.register(ApprovalType.RevokeAdminRole, ({ userId }, context) =>
      this.applyRevoke(userId as string, UserRole.Admin, context),
    );
    this.tasks.register({ name: 'Comptes d’équipe inactifs', run: () => this.removeInactive() });
  }

  /** Dernière activité : connexion ou attribution d'un rôle, la plus récente. */
  list(): Promise<StaffRow[]> {
    return this.database.query(
      `SELECT u.id, u."firstName", u."lastName", u.email, u.roles::text[] AS roles, u.status,
              (m."enabledAt" IS NOT NULL) AS "mfaEnabled",
              GREATEST(
                (SELECT MAX(s."lastUsedAt") FROM sessions s WHERE s."userId" = u.id),
                (SELECT MAX(e."occurredAt") FROM security_events e
                  WHERE e."userId" = u.id AND e.type = 'STAFF_ROLE_GRANTED')
              ) AS "lastActiveAt"
         FROM users u LEFT JOIN user_mfa m ON m."userId" = u.id
        WHERE u.roles && ARRAY['ADMIN', 'SUPPORT']::user_role[] AND u.status <> 'DELETED'
        ORDER BY u."lastName", u."firstName"`,
    );
  }

  async grant(
    actorId: string,
    { userId, role, reason }: { userId: string; role: StaffRole; reason: string },
    client: ClientContext,
  ) {
    const user = await this.get(userId);
    if (user.status !== UserStatus.Active) {
      throw conflict('ACCOUNT_NOT_ACTIVE', 'Ce compte n’est pas actif.');
    }
    if (user.roles.includes(role)) {
      throw conflict('ROLE_ALREADY_GRANTED', 'Cette personne a déjà ce rôle.');
    }
    return this.approvals.request(
      ApprovalType.GrantStaffRole,
      { userId, role },
      { actorId, reason, client },
    );
  }

  /** Retirer le support est immédiat ; retirer un administrateur demande l'accord d'un second. */
  async revoke(
    actorId: string,
    userId: string,
    role: StaffRole,
    reason: string,
    client: ClientContext,
  ) {
    if (actorId === userId) {
      throw forbidden('ADMIN_ACTION_DENIED', 'Vous ne pouvez pas retirer votre propre rôle.');
    }
    if (!(await this.get(userId)).roles.includes(role)) {
      throw conflict('ROLE_NOT_GRANTED', 'Cette personne n’a pas ce rôle.');
    }
    if (role === UserRole.Admin) {
      return this.approvals.request(
        ApprovalType.RevokeAdminRole,
        { userId },
        { actorId, reason, client },
      );
    }
    await this.applyRevoke(userId, role, {
      requestedBy: actorId,
      decidedBy: actorId,
      reason,
      client,
    });
    return null;
  }

  async resetMfa(actorId: string, userId: string, reason: string, client: ClientContext) {
    if (actorId === userId) {
      throw forbidden('ADMIN_ACTION_DENIED', 'Un autre administrateur doit le faire pour vous.');
    }
    await this.get(userId);
    if (!(await this.mfa.reset(userId))) {
      throw conflict('MFA_NOT_ENABLED', 'La double authentification n’est pas active.');
    }
    await this.sessions.revokeAll(userId, SessionRevocationReason.StaffRightsChanged);
    await this.record(SecurityEventType.MfaReset, userId, actorId, { reason }, client);
    await this.notifications.notify({ userId, template: NotificationTemplate.StaffMfaReset });
  }

  private async applyGrant(userId: string, role: StaffRole, context: ApprovalContext) {
    const { affected } = await this.users
      .createQueryBuilder()
      .update()
      .set({ roles: () => `array_append(roles, '${role}'::user_role)` })
      .where('id = :userId AND status = :status AND NOT (:role = ANY(roles))', {
        userId,
        role,
        status: UserStatus.Active,
      })
      .execute();
    if (!affected) throw conflict('ROLE_ALREADY_GRANTED', 'Ce rôle ne peut plus être donné.');
    await this.rightsChanged(SecurityEventType.StaffRoleGranted, userId, role, context);
  }

  private async applyRevoke(userId: string, role: StaffRole, context: ApprovalContext) {
    await this.users
      .createQueryBuilder()
      .update()
      .set({ roles: () => `array_remove(roles, '${role}'::user_role)` })
      .where('id = :userId', { userId })
      .execute();
    await this.rightsChanged(SecurityEventType.StaffRoleRevoked, userId, role, context);
  }

  /** Les sessions tombent : la personne se reconnecte avec ses nouveaux droits. */
  private async rightsChanged(
    type: SecurityEventType,
    userId: string,
    role: StaffRole,
    { requestedBy, decidedBy, reason, client }: ApprovalContext,
  ) {
    await this.sessions.revokeAll(userId, SessionRevocationReason.StaffRightsChanged);
    await this.record(type, userId, decidedBy, { role, reason, requestedBy }, client);
    await this.notifications.notify({
      userId,
      template: NotificationTemplate.StaffRoleChanged,
      params: {
        role: ROLE_LABELS[role],
        change: type === SecurityEventType.StaffRoleGranted ? 'donné' : 'retiré',
      },
    });
  }

  /** MFC-13A : un compte d'équipe oublié perd ses droits, jamais le dernier administrateur. */
  private async removeInactive(): Promise<void> {
    const days = this.settings.get('staff.inactiveDays');
    if (!days) return;
    const limit = new Date(this.clock.now().getTime() - days * 86_400_000);
    const staff = await this.list();
    const isActiveAdmin = (row: StaffRow) =>
      row.status === UserStatus.Active && row.roles.includes(UserRole.Admin);
    let admins = staff.filter(isActiveAdmin).length;
    for (const row of staff) {
      if (!row.lastActiveAt || row.lastActiveAt >= limit) continue;
      if (isActiveAdmin(row)) {
        if (admins === 1) continue;
        admins -= 1;
      }
      for (const role of STAFF_ROLES.filter((role) => row.roles.includes(role))) {
        await this.users
          .createQueryBuilder()
          .update()
          .set({ roles: () => `array_remove(roles, '${role}'::user_role)` })
          .where('id = :id', { id: row.id })
          .execute();
        await this.record(SecurityEventType.StaffRoleRevoked, row.id, undefined, {
          role,
          reason: 'INACTIVE',
          days,
        });
      }
      await this.sessions.revokeAll(row.id, SessionRevocationReason.StaffRightsChanged);
    }
  }

  private async get(userId: string): Promise<User> {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) throw notFound('USER_NOT_FOUND', 'Utilisateur introuvable.');
    return user;
  }

  private record(
    type: SecurityEventType,
    userId: string,
    actorId: string | undefined,
    metadata: Record<string, unknown>,
    client = SYSTEM,
  ) {
    return this.securityEvents.record({ type, userId, actorId, metadata, client });
  }
}
