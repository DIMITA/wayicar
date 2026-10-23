import {
  ExternalChannel,
  isMandatory,
  NotificationChannel as Ch,
  NotificationPriority as P,
  TemplateRule,
} from './notification-catalog';
import { NotificationPreferences, QuietHours } from './preferences';

/** D-058 : canaux visés par priorité, dans l'ordre de la bascule. */
const ROUTING: Record<P, ExternalChannel[]> = {
  [P.Critical]: [Ch.Push, Ch.Sms, Ch.Email],
  [P.High]: [Ch.Push, Ch.Sms, Ch.Email],
  [P.Normal]: [Ch.Push, Ch.Email],
  [P.Low]: [Ch.Push],
};

export interface RoutingInput {
  rule: TemplateRule;
  preferences: NotificationPreferences;
  /** Push : un appareil enregistré ; e-mail et SMS : une adresse connue. */
  reachable: Record<ExternalChannel, boolean>;
  /** Canaux choisis par l'auteur d'une campagne, à la place de la règle par priorité. */
  wanted?: ExternalChannel[];
}

const categoryEnabled = (rule: TemplateRule, preferences: NotificationPreferences) =>
  isMandatory(rule.category) || preferences.categories[rule.category] !== false;

const allowed = (channel: ExternalChannel, rule: TemplateRule, prefs: NotificationPreferences) =>
  rule.priority === P.Critical || prefs.channels[channel];

/**
 * Canaux hors application (MFC-09C §5). Le centre de notifications reçoit tout, toujours.
 * Critique : tous les canaux, préférences ignorées (MFC-09 §6). Catégorie obligatoire : au moins
 * l'e-mail. Push impossible : l'e-mail le remplace.
 */
export function selectChannels(input: RoutingInput): ExternalChannel[] {
  const { rule, preferences, reachable } = input;
  if (!categoryEnabled(rule, preferences)) return [];
  const wanted = (input.wanted ?? ROUTING[rule.priority]).filter((channel) =>
    allowed(channel, rule, preferences),
  );
  const channels = wanted.filter((channel) => reachable[channel]);
  if (channels.length > 0) return channels;
  const replacesPush = wanted.length > 0 && allowed(Ch.Email, rule, preferences);
  if ((replacesPush || isMandatory(rule.category)) && reachable[Ch.Email]) return [Ch.Email];
  return [];
}

/**
 * Canal suivant après un échec définitif, ou null (MFC-09C §5.7). Une catégorie obligatoire
 * finit toujours par l'e-mail, même désactivé.
 */
export function fallbackChannel(
  failed: ExternalChannel,
  used: ExternalChannel[],
  rule: TemplateRule,
  preferences: NotificationPreferences,
  reachable: Record<ExternalChannel, boolean>,
): ExternalChannel | null {
  const order =
    rule.priority === P.Critical || rule.priority === P.High
      ? [Ch.Push, Ch.Sms, Ch.Email]
      : [Ch.Push, Ch.Email];
  const after = order.slice(order.indexOf(failed) + 1) as ExternalChannel[];
  const lastResort = (channel: ExternalChannel) =>
    channel === Ch.Email && isMandatory(rule.category);
  return (
    after.find(
      (channel) =>
        !used.includes(channel) &&
        reachable[channel] &&
        (allowed(channel, rule, preferences) || lastResort(channel)),
    ) ?? null
  );
}

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;

const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

function localMinutes(instant: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return part('hour') * 60 + part('minute');
}

/**
 * Fin des heures de silence pour un push ou un SMS non critique, ou null : envoi immédiat.
 * L'e-mail ne réveille personne, il part tout de suite (D-060).
 */
export function deferUntil(
  now: Date,
  timezone: string,
  quietHours: QuietHours | null,
  priority: P,
  channel: ExternalChannel,
): Date | null {
  if (!quietHours || priority === P.Critical || channel === Ch.Email) return null;
  const local = localMinutes(now, timezone);
  const start = minutesOf(quietHours.start);
  const end = minutesOf(quietHours.end);
  const inside = start < end ? local >= start && local < end : local >= start || local < end;
  if (!inside) return null;
  const wait = (end - local + DAY_MINUTES) % DAY_MINUTES;
  const startOfMinute = Math.floor(now.getTime() / MINUTE_MS) * MINUTE_MS;
  return new Date(startOfMinute + wait * MINUTE_MS);
}
