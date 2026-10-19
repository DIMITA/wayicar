import { Injectable } from '@nestjs/common';
import { ClientContext } from '../../common/auth/auth-user';
import { conflict, DomainError } from '../../common/errors/domain-error';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SessionRevocationReason } from '../auth/entities/session.entity';
import { PasswordService } from '../auth/password.service';
import { SessionService } from '../auth/session.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { ActiveEngagementChecker } from './active-engagement.checker';
import { canReactivate } from './domain/account-status';
import { UserStatus } from './entities/user.entity';
import { toUserView, UserView } from './user.view';
import { UsersService } from './users.service';

@Injectable()
export class AccountStatusService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly engagements: ActiveEngagementChecker,
    private readonly notifications: NotificationService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  /** Désactivation volontaire, impossible avec une réservation ou un litige en cours (RM-PROF-006). */
  async deactivate(userId: string, password: string, client: ClientContext): Promise<void> {
    const user = await this.users.getById(userId);
    if (!(await this.passwords.verify(user.passwordHash, password))) {
      throw new DomainError('CURRENT_PASSWORD_INVALID', 'Le mot de passe est incorrect.');
    }
    await this.assertNoActiveEngagement(userId);
    await this.users.update(userId, {
      status: UserStatus.Deactivated,
      statusReason: 'Demande de l’utilisateur',
    });
    await this.sessions.revokeAll(userId, SessionRevocationReason.Deactivation);
    await this.securityEvents.record({
      type: SecurityEventType.AccountDeactivated,
      userId,
      client,
    });
    await this.notifications.notify({
      userId,
      template: NotificationTemplate.AccountDeactivated,
    });
  }

  async suspend(
    adminId: string,
    userId: string,
    reason: string,
    until: Date | null,
    client: ClientContext,
  ): Promise<UserView> {
    if (adminId === userId) {
      await this.securityEvents.record({
        type: SecurityEventType.AdminActionDenied,
        userId,
        client,
        actorId: adminId,
        result: 'FAILURE',
        metadata: { action: 'SUSPEND_SELF' },
      });
      throw new DomainError(
        'ADMIN_ACTION_DENIED',
        'Vous ne pouvez pas suspendre votre propre compte.',
        403,
      );
    }
    await this.users.getById(userId);
    const user = await this.users.update(userId, {
      status: UserStatus.Suspended,
      statusReason: reason,
      suspendedUntil: until,
    });
    await this.sessions.revokeAll(userId, SessionRevocationReason.Suspension);
    await this.securityEvents.record({
      type: SecurityEventType.AccountSuspended,
      userId,
      client,
      actorId: adminId,
      metadata: { reason, until: until?.toISOString() ?? null },
    });
    await this.notifications.notify({
      userId,
      template: NotificationTemplate.AccountSuspended,
    });
    return toUserView(user);
  }

  async reactivate(
    adminId: string,
    userId: string,
    reason: string,
    client: ClientContext,
  ): Promise<UserView> {
    const { status } = await this.users.getById(userId);
    if (!canReactivate(status)) {
      throw conflict(
        'ACCOUNT_NOT_REACTIVATABLE',
        'Seul un compte suspendu ou désactivé peut être réactivé.',
      );
    }
    const user = await this.users.update(userId, {
      status: UserStatus.Active,
      statusReason: reason,
      suspendedUntil: null,
      failedLoginCount: 0,
      lockedUntil: null,
    });
    await this.securityEvents.record({
      type: SecurityEventType.AccountReactivated,
      userId,
      client,
      actorId: adminId,
      metadata: { reason },
    });
    await this.notifications.notify({
      userId,
      template: NotificationTemplate.AccountReactivated,
    });
    return toUserView(user);
  }

  private async assertNoActiveEngagement(userId: string): Promise<void> {
    if (await this.engagements.hasActiveEngagement(userId)) {
      throw conflict(
        'ACTIVE_RESERVATION',
        'Impossible de désactiver le compte : une réservation ou un litige est en cours.',
      );
    }
  }
}
