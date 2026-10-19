import { Injectable } from '@nestjs/common';
import { ClientContext } from '../../common/auth/auth-user';
import { DomainError, forbidden, unauthorized } from '../../common/errors/domain-error';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { OtpChannel, OtpPurpose } from '../otp/entities/otp-code.entity';
import { OtpService } from '../otp/otp.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { User, UserStatus } from '../users/entities/user.entity';
import { toUserView, UserView } from '../users/user.view';
import { UsersService } from '../users/users.service';
import { LoginLockoutPolicy } from './domain/login-lockout';
import { PasswordService } from './password.service';
import { AuthTokens, SessionService } from './session.service';

export type LoginResult = AuthTokens & { user: UserView };

const invalidCredentials = () =>
  unauthorized('INVALID_CREDENTIALS', 'Identifiant ou mot de passe incorrect.');

@Injectable()
export class LoginService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly otp: OtpService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  async withPassword(
    identifier: string,
    password: string,
    client: ClientContext,
    now = new Date(),
  ): Promise<LoginResult> {
    const user = await this.users.findLiveByIdentifier(identifier);
    if (!user) {
      await this.securityEvents.record({
        type: SecurityEventType.LoginFailed,
        userId: null,
        client,
        result: 'FAILURE',
      });
      throw invalidCredentials();
    }
    this.assertCanLogin(user, now);

    if (!(await this.passwords.verify(user.passwordHash, password))) {
      await this.registerFailure(user, client, now);
      throw invalidCredentials();
    }
    return this.succeed(user, client, 'PASSWORD');
  }

  async requestOtp(rawPhone: string): Promise<void> {
    const user = await this.users.findLiveByIdentifier(rawPhone);
    if (!user || user.status !== UserStatus.Active) return;
    await this.otp.issue({
      destination: user.phone,
      purpose: OtpPurpose.Login,
      channel: OtpChannel.Sms,
      userId: user.id,
    });
  }

  async withOtp(
    rawPhone: string,
    code: string,
    client: ClientContext,
    now = new Date(),
  ): Promise<LoginResult> {
    const user = await this.users.findLiveByIdentifier(rawPhone);
    if (!user) throw new DomainError('OTP_INVALID', 'Code incorrect. Vérifiez le code reçu.');
    this.assertCanLogin(user, now);
    try {
      await this.otp.verify({
        destination: user.phone,
        purpose: OtpPurpose.Login,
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
    return this.succeed(user, client, 'OTP');
  }

  private assertCanLogin(user: User, now: Date): void {
    if (user.status === UserStatus.Suspended) {
      throw forbidden(
        'ACCOUNT_SUSPENDED',
        'Votre compte est suspendu. Contactez le support Wayicar.',
      );
    }
    if (user.status === UserStatus.Deactivated) {
      throw forbidden(
        'ACCOUNT_DEACTIVATED',
        'Ce compte est désactivé. Contactez le support pour le réactiver.',
      );
    }
    if (this.lockout().isLocked(user, now)) {
      throw new DomainError(
        'ACCOUNT_LOCKED',
        'Votre compte a été temporairement verrouillé après plusieurs tentatives infructueuses. Veuillez réessayer plus tard ou utiliser la procédure de récupération.',
        423,
        { lockedUntil: user.lockedUntil?.toISOString() },
      );
    }
  }

  private async registerFailure(user: User, client: ClientContext, now: Date): Promise<void> {
    const next = this.lockout().registerFailure(user, now);
    await this.users.update(user.id, next);
    await this.securityEvents.record({
      type: SecurityEventType.LoginFailed,
      userId: user.id,
      client,
      result: 'FAILURE',
    });
    if (next.lockedUntil) {
      await this.securityEvents.record({
        type: SecurityEventType.AccountLocked,
        userId: user.id,
        client,
        metadata: { lockedUntil: next.lockedUntil.toISOString() },
      });
      await this.notifications.notify({
        userId: user.id,
        template: NotificationTemplate.AccountLocked,
      });
    }
  }

  private async succeed(
    user: User,
    client: ClientContext,
    method: 'PASSWORD' | 'OTP',
  ): Promise<LoginResult> {
    const updated = await this.users.update(user.id, this.lockout().registerSuccess());
    await this.securityEvents.record({
      type: SecurityEventType.LoginSucceeded,
      userId: user.id,
      client,
      metadata: { method },
    });
    const tokens = await this.sessions.open(updated, client);
    return {
      ...tokens,
      user: toUserView(updated, await this.users.getPreferences(user.id)),
    };
  }

  private lockout(): LoginLockoutPolicy {
    return new LoginLockoutPolicy({
      maxFailures: this.settings.get('auth.maxLoginFailures'),
      lockMinutes: this.settings.get('auth.lockMinutes'),
    });
  }
}
