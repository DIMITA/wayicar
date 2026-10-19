import { Injectable } from '@nestjs/common';
import { ClientContext } from '../../common/auth/auth-user';
import { DomainError } from '../../common/errors/domain-error';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { OtpChannel, OtpPurpose } from '../otp/entities/otp-code.entity';
import { OtpService } from '../otp/otp.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { isSuspensionOver } from '../users/domain/account-status';
import { User, UserStatus } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { SessionRevocationReason } from './entities/session.entity';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';

export const NEUTRAL_RESET_MESSAGE =
  'Si un compte correspondant existe, des instructions de réinitialisation ont été envoyées.';

@Injectable()
export class PasswordManagementService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly otp: OtpService,
    private readonly notifications: NotificationService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  /** Réponse identique que le compte existe ou non (RM-08). */
  async forgot(identifier: string, client: ClientContext, now = new Date()): Promise<void> {
    const user = await this.users.findLiveByIdentifier(identifier);
    if (!user || (user.status === UserStatus.Suspended && !isSuspensionOver(user, now))) return;
    const target = resetTarget(user, identifier);
    if (!target) return;
    await this.otp
      .issue({ ...target, purpose: OtpPurpose.PasswordReset, userId: user.id })
      .catch(ignoreRateLimit);
    await this.securityEvents.record({
      type: SecurityEventType.PasswordResetRequested,
      userId: user.id,
      client,
    });
  }

  async reset(
    identifier: string,
    code: string,
    newPassword: string,
    client: ClientContext,
  ): Promise<void> {
    const user = await this.users.findLiveByIdentifier(identifier);
    const target = user && resetTarget(user, identifier);
    if (!user || !target) {
      throw new DomainError('OTP_INVALID', 'Code incorrect. Vérifiez le code reçu.');
    }
    this.passwords.assertStrong(newPassword, user);
    try {
      await this.otp.verify({
        destination: target.destination,
        purpose: OtpPurpose.PasswordReset,
        code,
      });
    } catch (error) {
      await this.securityEvents.record({
        type: SecurityEventType.OtpFailed,
        userId: user.id,
        client,
        result: 'FAILURE',
      });
      throw error;
    }
    await this.replacePassword(user, newPassword);
    await this.users.update(user.id, {
      failedLoginCount: 0,
      lockedUntil: null,
    });
    await this.sessions.revokeAll(user.id, SessionRevocationReason.PasswordReset);
    await this.securityEvents.record({
      type: SecurityEventType.PasswordReset,
      userId: user.id,
      client,
    });
    await this.notifications.notify({
      userId: user.id,
      template: NotificationTemplate.PasswordReset,
    });
  }

  async change(
    userId: string,
    sessionId: string,
    currentPassword: string,
    newPassword: string,
    client: ClientContext,
  ): Promise<void> {
    const user = await this.users.getById(userId);
    if (!(await this.passwords.verify(user.passwordHash, currentPassword))) {
      await this.securityEvents.record({
        type: SecurityEventType.PasswordChangeFailed,
        userId,
        client,
        result: 'FAILURE',
      });
      throw new DomainError('CURRENT_PASSWORD_INVALID', 'Le mot de passe actuel est incorrect.');
    }
    await this.replacePassword(user, newPassword);
    await this.sessions.revokeAll(userId, SessionRevocationReason.PasswordChanged, sessionId);
    await this.securityEvents.record({
      type: SecurityEventType.PasswordChanged,
      userId,
      client,
    });
    await this.notifications.notify({
      userId,
      template: NotificationTemplate.PasswordChanged,
    });
  }

  private async replacePassword(user: User, newPassword: string): Promise<void> {
    this.passwords.assertStrong(newPassword, user);
    if (await this.passwords.verify(user.passwordHash, newPassword)) {
      throw new DomainError(
        'PASSWORD_REUSED',
        'Le nouveau mot de passe doit être différent de l’actuel.',
      );
    }
    await this.users.update(user.id, {
      passwordHash: await this.passwords.hash(newPassword),
      passwordChangedAt: new Date(),
    });
  }
}

/** Une adresse e-mail non vérifiée n'a jamais prouvé appartenir au titulaire : pas de réinitialisation par elle. */
function resetTarget(
  user: User,
  identifier: string,
): { destination: string; channel: OtpChannel } | null {
  if (!identifier.includes('@')) return { destination: user.phone, channel: OtpChannel.Sms };
  return user.emailVerifiedAt ? { destination: user.email, channel: OtpChannel.Email } : null;
}

/** La demande reste neutre (RM-08) : un refus anti-abus ne doit pas révéler l'existence du compte. */
function ignoreRateLimit(error: unknown): void {
  if (!(error instanceof DomainError && error.code === 'OTP_RATE_LIMITED')) throw error;
}
