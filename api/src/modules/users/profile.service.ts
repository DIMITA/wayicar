import { Injectable } from '@nestjs/common';
import { ClientContext } from '../../common/auth/auth-user';
import { conflict, DomainError } from '../../common/errors/domain-error';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationPreferencesService } from '../../notifications/preferences.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { FileStorage } from '../../storage/file-storage';
import { detectImageType } from '../../storage/image-type';
import { OtpChannel, OtpPurpose } from '../otp/entities/otp-code.entity';
import { OtpService } from '../otp/otp.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { DEFAULT_PREFERENCES, UserPreferences } from './entities/user-preferences.entity';
import { UserRole } from './entities/user.entity';
import { ProfileUpdatePreferencesDto, UpdateProfileDto } from './profile.dto';
import { toUserView, UserView } from './user.view';
import { UsersService } from './users.service';
import { isIdentityLocked } from '../kyc/domain/kyc-status';

const IDENTITY_FIELDS = ['firstName', 'lastName', 'birthDate'] as const;

export type PreferencesView = Omit<UserPreferences, 'userId' | 'user' | 'updatedAt'> & {
  securityNotificationsMandatory: true;
};

@Injectable()
export class ProfileService {
  constructor(
    private readonly users: UsersService,
    private readonly otp: OtpService,
    private readonly storage: FileStorage,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationService,
    private readonly securityEvents: SecurityEventsService,
    private readonly notificationPreferences: NotificationPreferencesService,
  ) {}

  async getMe(userId: string): Promise<UserView> {
    const [user, preferences] = await Promise.all([
      this.users.getById(userId),
      this.users.getPreferences(userId),
    ]);
    return toUserView(user, preferences);
  }

  async update(
    userId: string,
    changes: UpdateProfileDto,
    client: ClientContext,
  ): Promise<UserView> {
    await this.assertIdentityEditable(userId, changes);
    const secondaryPhone = changes.secondaryPhone
      ? this.normalizeSecondaryPhone(changes.secondaryPhone)
      : changes.secondaryPhone;
    await this.users.update(userId, {
      ...trimmed(changes),
      ...(secondaryPhone !== undefined ? { secondaryPhone } : {}),
    });
    await this.securityEvents.record({
      type: SecurityEventType.ProfileUpdated,
      userId,
      client,
      metadata: { fields: Object.keys(changes) },
    });
    return this.getMe(userId);
  }

  async updatePhoto(userId: string, content: Buffer): Promise<UserView> {
    if (content.length > this.settings.get('profile.photoMaxBytes')) {
      throw new DomainError(
        'FILE_TOO_LARGE',
        'Image trop volumineuse (5 Mo maximum). Compressez-la puis réessayez.',
        413,
      );
    }
    const type = detectImageType(content);
    if (!type) {
      throw new DomainError(
        'FILE_TYPE_UNSUPPORTED',
        'Format de photo non supporté. Utilisez JPEG, PNG ou WebP.',
        415,
      );
    }
    const stored = await this.storage.save('profile-photos', type.extension, content);
    await this.users.update(userId, { photoUrl: stored.url });
    return this.getMe(userId);
  }

  async addRole(userId: string, role: UserRole, client: ClientContext): Promise<UserView> {
    const user = await this.users.getById(userId);
    if (!user.roles.includes(role)) {
      await this.users.update(userId, { roles: [...user.roles, role] });
      await this.securityEvents.record({
        type: SecurityEventType.RoleAdded,
        userId,
        client,
        metadata: { role },
      });
    }
    return this.getMe(userId);
  }

  async requestEmailChange(userId: string, rawEmail: string, client: ClientContext): Promise<void> {
    const email = rawEmail.trim().toLowerCase();
    const owner = await this.users.findLiveByEmail(email);
    if (owner && owner.id !== userId) {
      throw conflict('EMAIL_ALREADY_USED', 'Cette adresse e-mail est déjà associée à un compte.');
    }
    await this.users.update(userId, { pendingEmail: email });
    await this.otp.issue({
      destination: email,
      purpose: OtpPurpose.EmailVerification,
      channel: OtpChannel.Email,
      userId,
    });
    await this.securityEvents.record({
      type: SecurityEventType.EmailChangeRequested,
      userId,
      client,
    });
  }

  async sendEmailVerification(userId: string): Promise<void> {
    const user = await this.users.getById(userId);
    const destination = user.pendingEmail ?? (user.emailVerifiedAt ? null : user.email);
    if (!destination)
      throw new DomainError('EMAIL_ALREADY_VERIFIED', 'Votre adresse e-mail est déjà vérifiée.');
    await this.otp.issue({
      destination,
      purpose: OtpPurpose.EmailVerification,
      channel: OtpChannel.Email,
      userId,
    });
  }

  /** L'e-mail n'est remplacé qu'après vérification (RM-PROF-002) ; l'ancien canal est prévenu (RM-12). */
  async confirmEmail(userId: string, code: string, client: ClientContext): Promise<UserView> {
    const user = await this.users.getById(userId);
    const destination = user.pendingEmail ?? user.email;
    await this.otp.verify({
      destination,
      purpose: OtpPurpose.EmailVerification,
      code,
    });

    if (user.pendingEmail) {
      const owner = await this.users.findLiveByEmail(user.pendingEmail);
      if (owner && owner.id !== userId) {
        throw conflict('EMAIL_ALREADY_USED', 'Cette adresse e-mail est déjà associée à un compte.');
      }
      await this.users.update(userId, {
        email: user.pendingEmail,
        pendingEmail: null,
        emailVerifiedAt: new Date(),
      });
      await this.notifications.notify({
        userId,
        template: NotificationTemplate.EmailChanged,
        params: { newEmail: user.pendingEmail },
        extraEmail: user.email,
      });
    } else {
      await this.users.update(userId, { emailVerifiedAt: new Date() });
    }
    await this.securityEvents.record({
      type: SecurityEventType.EmailVerified,
      userId,
      client,
    });
    return this.getMe(userId);
  }

  async getPreferences(userId: string): Promise<PreferencesView> {
    return this.withChannels(userId, await this.users.getPreferences(userId));
  }

  /**
   * Les canaux push, SMS et e-mail sont ceux des préférences de notification (MFC-09B), source
   * unique du moteur ; WhatsApp reste ici en attendant D-062.
   */
  async updatePreferences(
    userId: string,
    changes: ProfileUpdatePreferencesDto,
  ): Promise<PreferencesView> {
    if (changes.notificationChannels) {
      const { push, sms, email } = changes.notificationChannels;
      await this.notificationPreferences.update(
        userId,
        { channels: { PUSH: push, SMS: sms, EMAIL: email } },
        { id: userId, role: 'USER' },
      );
    }
    return this.withChannels(userId, await this.users.savePreferences(userId, changes));
  }

  async resetPreferences(userId: string): Promise<PreferencesView> {
    await this.notificationPreferences.reset(userId, { id: userId, role: 'USER' });
    return this.withChannels(userId, await this.users.savePreferences(userId, DEFAULT_PREFERENCES));
  }

  private async withChannels(userId: string, preferences: UserPreferences) {
    const { channels } = await this.notificationPreferences.of(userId);
    const view = toPreferencesView(preferences);
    return {
      ...view,
      notificationChannels: {
        ...view.notificationChannels,
        push: channels.PUSH,
        sms: channels.SMS,
        email: channels.EMAIL,
      },
    };
  }

  /** Après transmission du KYC, changer d'identité invaliderait la vérification (MFC-02A §6). */
  private async assertIdentityEditable(userId: string, changes: UpdateProfileDto): Promise<void> {
    const user = await this.users.getById(userId);
    if (!isIdentityLocked(user.kycStatus)) return;
    const changed = IDENTITY_FIELDS.some(
      (field) => changes[field] !== undefined && changes[field]?.trim() !== user[field],
    );
    if (changed) {
      throw conflict(
        'IDENTITY_LOCKED',
        'Votre identité est en cours de vérification ou vérifiée : contactez le support pour modifier vos nom, prénom ou date de naissance.',
      );
    }
  }

  private normalizeSecondaryPhone(raw: string): string {
    const phone = this.users.normalizePhone(raw);
    if (!phone) throw new DomainError('PHONE_INVALID', "Le numéro secondaire n'est pas valide.");
    return phone;
  }
}

function trimmed(changes: UpdateProfileDto): Partial<UpdateProfileDto> {
  const { secondaryPhone: _ignored, ...rest } = changes;
  return Object.fromEntries(
    Object.entries(rest).map(([key, value]) => [
      key,
      typeof value === 'string' ? value.trim() : value,
    ]),
  );
}

function toPreferencesView(preferences: UserPreferences): PreferencesView {
  const { userId: _userId, user: _user, updatedAt: _updatedAt, ...view } = preferences;
  return { ...view, securityNotificationsMandatory: true };
}
