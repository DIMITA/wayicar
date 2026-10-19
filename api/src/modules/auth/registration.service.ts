import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ClientContext } from '../../common/auth/auth-user';
import { conflict, DomainError, unauthorized } from '../../common/errors/domain-error';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { OtpChannel, OtpPurpose } from '../otp/entities/otp-code.entity';
import { OtpService } from '../otp/otp.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { SELF_SERVICE_ROLES, UserRole } from '../users/entities/user.entity';
import { toUserView, UserView } from '../users/user.view';
import { UsersService } from '../users/users.service';
import { PasswordService } from './password.service';
import { AuthTokens, SessionService } from './session.service';

export interface CompleteRegistration {
  registrationToken: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  acceptTerms: boolean;
  roles: UserRole[];
}

const REGISTRATION_AUDIENCE = 'registration';

@Injectable()
export class RegistrationService {
  constructor(
    private readonly users: UsersService,
    private readonly otp: OtpService,
    private readonly jwt: JwtService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  async start(rawPhone: string): Promise<{ expiresInSeconds: number }> {
    const phone = await this.availablePhone(rawPhone);
    return this.otp.issue({
      destination: phone,
      purpose: OtpPurpose.Registration,
      channel: OtpChannel.Sms,
    });
  }

  async verifyPhone(rawPhone: string, code: string): Promise<{ registrationToken: string }> {
    const phone = await this.availablePhone(rawPhone);
    await this.otp.verify({
      destination: phone,
      purpose: OtpPurpose.Registration,
      code,
    });
    const registrationToken = await this.jwt.signAsync(
      { phone },
      {
        audience: REGISTRATION_AUDIENCE,
        expiresIn: `${this.settings.get('auth.registrationTokenMinutes')}m`,
      },
    );
    return { registrationToken };
  }

  async complete(
    input: CompleteRegistration,
    client: ClientContext,
  ): Promise<AuthTokens & { user: UserView }> {
    if (!input.acceptTerms) {
      throw new DomainError(
        'TERMS_NOT_ACCEPTED',
        'Vous devez accepter les CGU et la politique de confidentialité.',
      );
    }
    const phone = await this.phoneFromToken(input.registrationToken);
    await this.availablePhone(phone);
    const email = input.email.trim().toLowerCase();
    if (await this.users.findLiveByEmail(email)) {
      throw conflict('EMAIL_ALREADY_USED', 'Cette adresse e-mail est déjà associée à un compte.');
    }
    this.passwords.assertStrong(input.password, {
      email,
      phone,
      firstName: input.firstName,
      lastName: input.lastName,
    });

    const user = await this.users.create({
      phone,
      email,
      passwordHash: await this.passwords.hash(input.password),
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      roles: selfServiceRoles(input.roles),
      termsVersion: this.settings.get('terms.currentVersion'),
    });
    await this.securityEvents.record({
      type: SecurityEventType.Registered,
      userId: user.id,
      client,
    });
    await this.notifications.notify({
      userId: user.id,
      template: NotificationTemplate.Welcome,
    });
    await this.otp.issue({
      destination: email,
      purpose: OtpPurpose.EmailVerification,
      channel: OtpChannel.Email,
      userId: user.id,
    });

    const tokens = await this.sessions.open(user, client);
    return { ...tokens, user: toUserView(user) };
  }

  private async availablePhone(rawPhone: string): Promise<string> {
    const phone = this.users.normalizePhone(rawPhone);
    if (!phone) {
      throw new DomainError(
        'PHONE_INVALID',
        "Ce numéro n'est pas valide. Saisissez-le avec l'indicatif du pays, par exemple +229.",
      );
    }
    if (await this.users.findLiveByPhone(phone)) {
      throw conflict(
        'PHONE_ALREADY_USED',
        'Ce numéro est déjà associé à un compte. Connectez-vous.',
      );
    }
    return phone;
  }

  private async phoneFromToken(token: string): Promise<string> {
    try {
      const { phone } = await this.jwt.verifyAsync<{ phone: string }>(token, {
        audience: REGISTRATION_AUDIENCE,
      });
      return phone;
    } catch {
      throw unauthorized(
        'REGISTRATION_TOKEN_INVALID',
        'La vérification du numéro a expiré. Recommencez l’inscription.',
      );
    }
  }
}

function selfServiceRoles(requested: UserRole[]): UserRole[] {
  const roles = requested.filter((role) =>
    (SELF_SERVICE_ROLES as readonly UserRole[]).includes(role),
  );
  return roles.length > 0 ? [...new Set(roles)] : [UserRole.Driver];
}
