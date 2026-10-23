import {
  NotificationCategory as C,
  NotificationChannel as Ch,
  NotificationPriority as P,
} from './notification-catalog';
import { applyPreferenceUpdate, defaultPreferences } from './preferences';
import { deferUntil, fallbackChannel, selectChannels } from './routing';

const reachable = { [Ch.Push]: true, [Ch.Email]: true, [Ch.Sms]: true };
const noPush = { ...reachable, [Ch.Push]: false };
const prefs = (update = {}) => applyPreferenceUpdate(defaultPreferences('fr'), update, ['fr']);

describe('Choix des canaux (MFC-09C §5, D-058)', () => {
  it('envoie une notification critique partout, même contre les préférences', () => {
    const channels = selectChannels({
      rule: { category: C.Payments, priority: P.Critical },
      preferences: prefs({ channels: { SMS: false, EMAIL: false } }),
      reachable,
    });
    expect(channels).toEqual([Ch.Push, Ch.Sms, Ch.Email]);
  });

  it('respecte les canaux désactivés pour une priorité élevée', () => {
    const channels = selectChannels({
      rule: { category: C.Bookings, priority: P.High },
      preferences: prefs({ channels: { SMS: false } }),
      reachable,
    });
    expect(channels).toEqual([Ch.Push, Ch.Email]);
  });

  it("n'envoie pas de SMS pour une priorité normale, ni d'e-mail pour une faible", () => {
    const base = { preferences: prefs({ categories: { MARKETING: true } }), reachable };
    expect(selectChannels({ ...base, rule: { category: C.Vehicles, priority: P.Normal } })).toEqual(
      [Ch.Push, Ch.Email],
    );
    expect(selectChannels({ ...base, rule: { category: C.Marketing, priority: P.Low } })).toEqual([
      Ch.Push,
    ]);
  });

  it("n'envoie rien hors de l'application pour une catégorie désactivée", () => {
    expect(
      selectChannels({
        rule: { category: C.Vehicles, priority: P.High },
        preferences: prefs({ categories: { VEHICLES: false } }),
        reachable,
      }),
    ).toEqual([]);
  });

  it('exige le consentement pour le marketing', () => {
    expect(
      selectChannels({
        rule: { category: C.Marketing, priority: P.Low },
        preferences: prefs(),
        reachable,
      }),
    ).toEqual([]);
  });

  it('écarte le push sans appareil enregistré et se rabat sur l’e-mail', () => {
    expect(
      selectChannels({
        rule: { category: C.Marketing, priority: P.Low },
        preferences: prefs({ categories: { MARKETING: true } }),
        reachable: noPush,
      }),
    ).toEqual([Ch.Email]);
  });

  it('garde au moins un canal pour une catégorie obligatoire', () => {
    expect(
      selectChannels({
        rule: { category: C.Contracts, priority: P.High },
        preferences: prefs({ channels: { PUSH: false, SMS: false, EMAIL: false } }),
        reachable,
      }),
    ).toEqual([Ch.Email]);
  });

  it('suit les canaux choisis pour une campagne, filtrés par les préférences', () => {
    const base = { rule: { category: C.Service, priority: P.Normal }, reachable };
    expect(selectChannels({ ...base, preferences: prefs(), wanted: [Ch.Sms] })).toEqual([Ch.Sms]);
    expect(
      selectChannels({
        ...base,
        preferences: prefs({ channels: { SMS: false } }),
        wanted: [Ch.Sms],
      }),
    ).toEqual([Ch.Email]);
  });
});

describe('Bascule après un échec définitif (MFC-09C §5.7)', () => {
  it('passe du push au SMS puis à l’e-mail pour une notification importante', () => {
    const rule = { category: C.Bookings, priority: P.High };
    expect(fallbackChannel(Ch.Push, [Ch.Push], rule, prefs(), reachable)).toBe(Ch.Sms);
    expect(fallbackChannel(Ch.Sms, [Ch.Push, Ch.Sms], rule, prefs(), reachable)).toBe(Ch.Email);
    expect(fallbackChannel(Ch.Email, [Ch.Push, Ch.Sms, Ch.Email], rule, prefs(), reachable)).toBe(
      null,
    );
  });

  it('ne bascule pas vers le SMS pour une notification normale', () => {
    const rule = { category: C.Vehicles, priority: P.Normal };
    expect(fallbackChannel(Ch.Push, [Ch.Push], rule, prefs(), reachable)).toBe(Ch.Email);
    expect(fallbackChannel(Ch.Push, [Ch.Push, Ch.Email], rule, prefs(), reachable)).toBe(null);
  });

  it('respecte les canaux désactivés, sauf en critique', () => {
    const off = prefs({ channels: { SMS: false } });
    expect(
      fallbackChannel(
        Ch.Push,
        [Ch.Push],
        { category: C.Bookings, priority: P.High },
        off,
        reachable,
      ),
    ).toBe(Ch.Email);
    expect(
      fallbackChannel(
        Ch.Push,
        [Ch.Push],
        { category: C.Payments, priority: P.Critical },
        off,
        reachable,
      ),
    ).toBe(Ch.Sms);
  });
});

describe('Bascule d’une notification obligatoire', () => {
  it('finit par l’e-mail même désactivé', () => {
    const off = prefs({ channels: { SMS: false, EMAIL: false } });
    const rule = { category: C.Contracts, priority: P.High };
    expect(fallbackChannel(Ch.Push, [Ch.Push], rule, off, reachable)).toBe(Ch.Email);
  });
});

describe('Heures de silence (MFC-09B §6, D-060)', () => {
  const quiet = { start: '22:00', end: '07:00' };
  const cotonou = 'Africa/Porto-Novo';
  // 23:30 à Cotonou (UTC+1)
  const night = new Date('2026-10-23T22:30:00Z');

  it('reporte push et SMS à la fin de la plage', () => {
    expect(deferUntil(night, cotonou, quiet, P.High, Ch.Sms)).toEqual(
      new Date('2026-10-24T06:00:00Z'),
    );
    expect(deferUntil(night, cotonou, quiet, P.Normal, Ch.Push)).toEqual(
      new Date('2026-10-24T06:00:00Z'),
    );
  });

  it('gère une plage qui ne passe pas minuit', () => {
    const lunch = { start: '12:00', end: '14:00' };
    expect(deferUntil(new Date('2026-10-23T11:15:00Z'), cotonou, lunch, P.High, Ch.Push)).toEqual(
      new Date('2026-10-23T13:00:00Z'),
    );
  });

  it("n'applique pas la plage aux notifications critiques ni aux e-mails", () => {
    expect(deferUntil(night, cotonou, quiet, P.Critical, Ch.Sms)).toBeNull();
    expect(deferUntil(night, cotonou, quiet, P.High, Ch.Email)).toBeNull();
  });

  it('envoie tout de suite hors de la plage', () => {
    expect(deferUntil(new Date('2026-10-23T09:00:00Z'), cotonou, quiet, P.High, Ch.Sms)).toBeNull();
    expect(deferUntil(night, cotonou, null, P.High, Ch.Sms)).toBeNull();
  });
});
