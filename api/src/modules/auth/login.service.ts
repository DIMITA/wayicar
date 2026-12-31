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
import { isSuspensionOver } from '../users/domain/account-status';
import { User, UserStatus } from '../users/entities/user.entity';
import { toUserView, UserView } from '../users/user.view';
import { UsersService } from '../users/users.service';
import { LoginLockoutPolicy } from './domain/login-lockout';
import { MfaService } from './mfa.service';
import { PasswordService } from './password.service';
import { AuthTokens, SessionService } from './session.service';

export type LoginResult = AuthTokens & { user: UserView };

const invalidCredentials = () =>
  unauthorized('INVALID_CREDENTIALS', 'Identifiant ou mot de passe incorrect.');

/**
 * Le verrouillage temporaire est signalé avant toute vérification (CA-05) ; la suspension et la
 * désactivation ne le sont qu'après un secret valide, pour ne rien révéler à un tiers.
 */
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
    private readonly mfa: MfaService,
  ) {}

  async withPassword(
    identifier: string,
    password: string,
    client: ClientContext,
    mfaCode?: string,
    now = new Date(),
  ): Promise<LoginResult> {
    const user = await this.users.findLiveByIdentifier(identifier);
    if (!user) {
      await this.passwords.verify(null, password);
      await this.securityEvents.record({
        type: SecurityEventType.LoginFailed,
        userId: null,
        client,
        result: 'FAILURE',
      });
      throw invalidCredentials();
    }
    this.assertNotLocked(user, now);

    if (!(await this.passwords.verify(user.passwordHash, password))) {
      await this.registerFailure(user, client, now);
      throw invalidCredentials();
    }
    const active = await this.assertActive(user, client, now);
    const mfa = await this.challenge(active, mfaCode, client, now);
    return this.succeed(active, client, 'PASSWORD', mfa);
  }

  async requestOtp(rawPhone: string, now = new Date()): Promise<void> {
    const user = await this.users.findLiveByIdentifier(rawPhone);
    if (!user || !(user.status === UserStatus.Active || isSuspensionOver(user, now))) return;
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
    mfaCode?: string,
    now = new Date(),
  ): Promise<LoginResult> {
    const user = await this.users.findLiveByIdentifier(rawPhone);
    if (!user) throw new DomainError('OTP_INVALID', 'Code incorrect. Vérifiez le code reçu.');
    this.assertNotLocked(user, now);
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
    const active = await this.assertActive(user, client, now);
    const mfa = await this.challenge(active, mfaCode, client, now);
    return this.succeed(active, client, 'OTP', mfa);
  }

  /** Un code faux compte comme un échec de connexion : six chiffres se devinent sans verrouillage. */
  private async challenge(
    user: User,
    code: string | undefined,
    client: ClientContext,
    now: Date,
  ): Promise<boolean> {
    try {
      return await this.mfa.challenge(user.id, code, client);
    } catch (error) {
      if (code) await this.registerFailure(user, client, now);
      throw error;
    }
  }

  private assertNotLocked(user: User, now: Date): void {
    if (this.lockout().isLocked(user, now)) {
      throw new DomainError(
        'ACCOUNT_LOCKED',
        'Votre compte a été temporairement verrouillé après plusieurs tentatives infructueuses. Veuillez réessayer plus tard ou utiliser la procédure de récupération.',
        423,
        { lockedUntil: user.lockedUntil?.toISOString() },
      );
    }
  }

  private async assertActive(user: User, client: ClientContext, now: Date): Promise<User> {
    const current = isSuspensionOver(user, now)
      ? await this.liftExpiredSuspension(user, client, now)
      : user;
    if (current.status === UserStatus.Suspended) {
      throw forbidden(
        'ACCOUNT_SUSPENDED',
        'Votre compte est suspendu. Contactez le support Wayicar.',
      );
    }
    if (current.status === UserStatus.Deactivated) {
      throw forbidden(
        'ACCOUNT_DEACTIVATED',
        'Ce compte est désactivé. Contactez le support pour le réactiver.',
      );
    }
    return current;
  }

  private async liftExpiredSuspension(user: User, client: ClientContext, now: Date): Promise<User> {
    if (await this.users.liftExpiredSuspension(user.id, now)) {
      await this.securityEvents.record({
        type: SecurityEventType.AccountReactivated,
        userId: user.id,
        client,
        metadata: { reason: 'SUSPENSION_EXPIRED' },
      });
    }
    return this.users.getById(user.id);
  }

  private async registerFailure(user: User, client: ClientContext, now: Date): Promise<void> {
    const policy = this.lockout();
    const { previous, current } = await this.users.updateLocked(user.id, (latest) =>
      policy.registerFailure(latest, now),
    );
    await this.securityEvents.record({
      type: SecurityEventType.LoginFailed,
      userId: user.id,
      client,
      result: 'FAILURE',
    });
    if (!policy.isLocked(previous, now) && policy.isLocked(current, now)) {
      await this.securityEvents.record({
        type: SecurityEventType.AccountLocked,
        userId: user.id,
        client,
        metadata: { lockedUntil: current.lockedUntil?.toISOString() },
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
    mfa: boolean,
  ): Promise<LoginResult> {
    const updated = await this.users.update(user.id, this.lockout().registerSuccess());
    await this.securityEvents.record({
      type: SecurityEventType.LoginSucceeded,
      userId: user.id,
      client,
      metadata: { method, mfa },
    });
    const tokens = await this.sessions.open(updated, client, { mfa });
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
