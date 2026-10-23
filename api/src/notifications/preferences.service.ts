import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { Repository } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { conflict } from '../common/errors/domain-error';
import { timezoneOf } from '../modules/vehicles/domain/vehicle-details';
import { SettingsService } from '../settings/settings.service';
import { isMandatory, NotificationCategory, USER_CATEGORIES } from './domain/notification-catalog';
import {
  applyPreferenceUpdate,
  defaultPreferences,
  NotificationPreferences,
  PreferenceUpdate,
} from './domain/preferences';
import { NotificationPreferenceChange } from './entities/notification-preference-change.entity';
import { NotificationPreference } from './entities/notification-preference.entity';
import { applyNotificationRule } from './notifications.errors';

export interface PreferencesView extends NotificationPreferences {
  /** DEFAULT : configuration initiale, CUSTOM : personnalisée (MFC-09B §7). */
  status: 'DEFAULT' | 'CUSTOM';
  version: number;
  updatedAt: Date | null;
  timezone: string;
  languages: string[];
  mandatoryCategories: string[];
}

export interface PreferenceActor {
  id: string;
  role: 'USER' | 'ADMIN';
}

/** Fuseau des heures de silence : celui du pays du numéro (UEMOA, D-060). */
export const timezoneOfPhone = (phone: string) =>
  timezoneOf(parsePhoneNumberFromString(phone)?.country ?? null);

/** Préférences de notification (MFC-09B), appliquées dès l'enregistrement. */
@Injectable()
export class NotificationPreferencesService {
  constructor(
    @InjectRepository(NotificationPreference)
    private readonly preferences: Repository<NotificationPreference>,
    @InjectRepository(NotificationPreferenceChange)
    private readonly changes: Repository<NotificationPreferenceChange>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async of(userId: string): Promise<NotificationPreferences> {
    const row = await this.preferences.findOneBy({ userId });
    return row ? this.toPreferences(row) : this.defaults();
  }

  async view(userId: string, phone: string): Promise<PreferencesView> {
    const row = await this.preferences.findOneBy({ userId });
    return {
      ...(row ? this.toPreferences(row) : this.defaults()),
      status: row ? 'CUSTOM' : 'DEFAULT',
      version: row?.version ?? 0,
      updatedAt: row?.updatedAt ?? null,
      timezone: timezoneOfPhone(phone),
      languages: this.settings.get('notifications.languages'),
      mandatoryCategories: USER_CATEGORIES.filter((category) => isMandatory(category)),
    };
  }

  /** `version` : celle lue par l'appareil ; une modification faite ailleurs entre-temps échoue. */
  async update(
    userId: string,
    update: PreferenceUpdate,
    actor: PreferenceActor,
    version?: number,
  ): Promise<void> {
    const row = await this.preferences.findOneBy({ userId });
    if (version !== undefined && version !== (row?.version ?? 0)) throw versionChanged();
    const before = row ? this.toPreferences(row) : this.defaults();
    const after = applyNotificationRule(() =>
      applyPreferenceUpdate(before, update, this.settings.get('notifications.languages')),
    );
    await this.save(userId, row, after, actor);
    await this.log(userId, before, after, actor, false);
  }

  async reset(userId: string, actor: PreferenceActor): Promise<void> {
    const row = await this.preferences.findOneBy({ userId });
    if (!row) return;
    const before = this.toPreferences(row);
    await this.preferences.delete({ userId });
    await this.log(userId, before, this.defaults(), actor, true);
  }

  history(userId: string): Promise<NotificationPreferenceChange[]> {
    return this.changes.find({ where: { userId }, order: { occurredAt: 'DESC' }, take: 100 });
  }

  private async save(
    userId: string,
    row: NotificationPreference | null,
    after: NotificationPreferences,
    actor: PreferenceActor,
  ): Promise<void> {
    const values = { ...after, updatedAt: this.clock.now(), updatedBy: actor.id };
    if (!row) {
      await this.preferences.insert({ userId, ...values, version: 1 });
      return;
    }
    const result = await this.preferences.update(
      { userId, version: row.version },
      { ...values, version: row.version + 1 },
    );
    if (!result.affected) throw versionChanged();
  }

  private log(
    userId: string,
    before: NotificationPreferences,
    after: NotificationPreferences,
    actor: PreferenceActor,
    reset: boolean,
  ) {
    return this.changes.insert({
      userId,
      actorId: actor.id,
      actorRole: actor.role,
      reset,
      before,
      after,
      occurredAt: this.clock.now(),
    });
  }

  private defaults(): NotificationPreferences {
    return defaultPreferences(this.settings.get('notifications.languages')[0]);
  }

  /** Une catégorie ajoutée après l'enregistrement prend sa valeur par défaut. */
  private toPreferences(row: NotificationPreference): NotificationPreferences {
    const defaults = this.defaults();
    return {
      channels: { ...defaults.channels, ...row.channels },
      categories: { ...defaults.categories, ...row.categories, ...mandatoryOn() },
      language: row.language,
      quietHours: row.quietHours,
    };
  }
}

const mandatoryOn = () =>
  Object.fromEntries(
    USER_CATEGORIES.filter((category: NotificationCategory) => isMandatory(category)).map(
      (category) => [category, true],
    ),
  );

const versionChanged = () =>
  conflict(
    'PREFERENCES_VERSION_CHANGED',
    'Vos préférences ont été modifiées sur un autre appareil. Rechargez-les avant de les changer.',
  );
