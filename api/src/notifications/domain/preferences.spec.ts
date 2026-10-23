import { NotificationCategory as C, NotificationChannel as Ch } from './notification-catalog';
import { NotificationRuleError } from './notification-rule-error';
import { applyPreferenceUpdate, defaultPreferences } from './preferences';

const LANGUAGES = ['fr'];
const codeOf = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof NotificationRuleError) return error.code;
    throw error;
  }
  return null;
};

describe('Préférences de notification (MFC-09B)', () => {
  it('active par défaut tous les canaux et catégories, sauf le marketing (consentement)', () => {
    const prefs = defaultPreferences('fr');
    expect(prefs.channels).toEqual({ [Ch.Push]: true, [Ch.Email]: true, [Ch.Sms]: true });
    expect(prefs.categories[C.Bookings]).toBe(true);
    expect(prefs.categories[C.Marketing]).toBe(false);
    expect(prefs.quietHours).toBeNull();
    expect(prefs.language).toBe('fr');
  });

  it('fusionne une modification partielle', () => {
    const next = applyPreferenceUpdate(
      defaultPreferences('fr'),
      {
        channels: { [Ch.Sms]: false },
        categories: { [C.Vehicles]: false, [C.Marketing]: true },
        quietHours: { start: '22:00', end: '07:00' },
      },
      LANGUAGES,
    );
    expect(next.channels).toEqual({ [Ch.Push]: true, [Ch.Email]: true, [Ch.Sms]: false });
    expect(next.categories[C.Vehicles]).toBe(false);
    expect(next.categories[C.Marketing]).toBe(true);
    expect(next.categories[C.Bookings]).toBe(true);
    expect(next.quietHours).toEqual({ start: '22:00', end: '07:00' });
  });

  it('refuse de désactiver une catégorie obligatoire', () => {
    for (const category of [C.Security, C.Contracts, C.Payments]) {
      expect(
        codeOf(() =>
          applyPreferenceUpdate(
            defaultPreferences('fr'),
            { categories: { [category]: false } },
            LANGUAGES,
          ),
        ),
      ).toBe('PREFERENCE_MANDATORY');
    }
  });

  it('refuse une catégorie ou un canal inconnu', () => {
    const prefs = defaultPreferences('fr');
    expect(
      codeOf(() => applyPreferenceUpdate(prefs, { categories: { SERVICE: false } }, LANGUAGES)),
    ).toBe('PREFERENCE_CATEGORY_UNKNOWN');
    expect(
      codeOf(() => applyPreferenceUpdate(prefs, { channels: { WHATSAPP: true } }, LANGUAGES)),
    ).toBe('PREFERENCE_CHANNEL_UNKNOWN');
  });

  it('refuse des heures de silence vides ou mal formées (préférences incompatibles)', () => {
    const prefs = defaultPreferences('fr');
    expect(
      codeOf(() =>
        applyPreferenceUpdate(prefs, { quietHours: { start: '22:00', end: '22:00' } }, LANGUAGES),
      ),
    ).toBe('QUIET_HOURS_INVALID');
    expect(
      codeOf(() =>
        applyPreferenceUpdate(prefs, { quietHours: { start: '25:00', end: '07:00' } }, LANGUAGES),
      ),
    ).toBe('QUIET_HOURS_INVALID');
  });

  it('retire les heures de silence avec null', () => {
    const prefs = { ...defaultPreferences('fr'), quietHours: { start: '22:00', end: '07:00' } };
    expect(applyPreferenceUpdate(prefs, { quietHours: null }, LANGUAGES).quietHours).toBeNull();
  });

  it('refuse une langue non proposée', () => {
    expect(
      codeOf(() => applyPreferenceUpdate(defaultPreferences('fr'), { language: 'en' }, LANGUAGES)),
    ).toBe('LANGUAGE_UNSUPPORTED');
  });
});
