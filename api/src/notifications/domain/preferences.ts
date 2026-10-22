import {
  EXTERNAL_CHANNELS,
  ExternalChannel,
  isMandatory,
  NotificationCategory,
  USER_CATEGORIES,
} from './notification-catalog';
import { NotificationRuleError } from './notification-rule-error';

export interface QuietHours {
  /** Heure locale HH:MM ; la plage peut passer minuit (22:00 → 07:00). */
  start: string;
  end: string;
}

export interface NotificationPreferences {
  channels: Record<ExternalChannel, boolean>;
  categories: Record<string, boolean>;
  language: string;
  quietHours: QuietHours | null;
}

export interface PreferenceUpdate {
  channels?: Record<string, boolean>;
  categories?: Record<string, boolean>;
  language?: string;
  quietHours?: QuietHours | null;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** MFC-09B §7 « Par défaut » : tout est actif, sauf le marketing qui attend un consentement. */
export function defaultPreferences(language: string): NotificationPreferences {
  return {
    channels: Object.fromEntries(EXTERNAL_CHANNELS.map((channel) => [channel, true])) as Record<
      ExternalChannel,
      boolean
    >,
    categories: Object.fromEntries(
      USER_CATEGORIES.map((category) => [category, category !== NotificationCategory.Marketing]),
    ),
    language,
    quietHours: null,
  };
}

export function applyPreferenceUpdate(
  current: NotificationPreferences,
  update: PreferenceUpdate,
  languages: readonly string[],
): NotificationPreferences {
  for (const channel of Object.keys(update.channels ?? {})) {
    if (!(EXTERNAL_CHANNELS as readonly string[]).includes(channel)) {
      throw new NotificationRuleError('PREFERENCE_CHANNEL_UNKNOWN', { channel });
    }
  }
  for (const [category, enabled] of Object.entries(update.categories ?? {})) {
    if (!(USER_CATEGORIES as string[]).includes(category)) {
      throw new NotificationRuleError('PREFERENCE_CATEGORY_UNKNOWN', { category });
    }
    if (!enabled && isMandatory(category as NotificationCategory)) {
      throw new NotificationRuleError('PREFERENCE_MANDATORY', { category });
    }
  }
  if (update.language !== undefined && !languages.includes(update.language)) {
    throw new NotificationRuleError('LANGUAGE_UNSUPPORTED', { languages });
  }
  if (update.quietHours) assertQuietHours(update.quietHours);
  return {
    channels: { ...current.channels, ...update.channels },
    categories: { ...current.categories, ...update.categories },
    language: update.language ?? current.language,
    quietHours: update.quietHours === undefined ? current.quietHours : update.quietHours,
  };
}

function assertQuietHours({ start, end }: QuietHours): void {
  if (!TIME.test(start) || !TIME.test(end) || start === end) {
    throw new NotificationRuleError('QUIET_HOURS_INVALID');
  }
}
