import { VehicleRuleError } from './vehicle-rule-error';

export interface IcalEvent {
  title: string | null;
  startAt: Date;
  endAt: Date;
}

const DAY_MS = 86_400_000;
const MAX_LINE_BYTES = 75;

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const escapeText = (text: string) =>
  text.replace(/[\\;,]/g, (char) => `\\${char}`).replace(/\r?\n/g, '\\n');
const unescapeText = (text: string) =>
  text.replace(/\\([nN\\;,])/g, (_, char: string) => (char.toLowerCase() === 'n' ? '\n' : char));

/** RFC 5545 §3.1 : lignes de 75 octets, suites précédées d'une espace. */
function fold(line: string): string {
  const parts: string[] = [];
  let current = '';
  for (const char of line) {
    if (Buffer.byteLength(current + char) > MAX_LINE_BYTES) {
      parts.push(current);
      current = ' ';
    }
    current += char;
  }
  return [...parts, current].join('\r\n');
}

export function toIcal(
  name: string,
  events: (IcalEvent & { id: string })[],
  generatedAt: Date,
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wayicar//Calendrier//FR',
    `X-WR-CALNAME:${escapeText(name)}`,
    ...events.flatMap((event) => [
      'BEGIN:VEVENT',
      `UID:${event.id}@wayicar`,
      `DTSTAMP:${stamp(generatedAt)}`,
      `DTSTART:${stamp(event.startAt)}`,
      `DTEND:${stamp(event.endAt)}`,
      `SUMMARY:${escapeText(event.title ?? 'Indisponible')}`,
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** Décalage du fuseau à cet instant, en millisecondes. */
function offsetOf(instant: number, timezone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
      .formatToParts(new Date(instant))
      .map((part) => [part.type, Number(part.value)]),
  );
  const local = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return local - instant;
}

function parseDate(value: string, parameters: string, timezone: string): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day, hour = '0', minute = '0', second = '0', utc] = match;
  const local = Date.UTC(+year, +month - 1, +day, +hour, +minute, +second);
  if (utc) return new Date(local);
  const declared = /TZID=([^;:]+)/.exec(parameters)?.[1];
  try {
    return new Date(local - offsetOf(local, declared ?? timezone));
  } catch {
    // Fuseau inconnu (noms propres à Outlook) : celui du véhicule.
    return new Date(local - offsetOf(local, timezone));
  }
}

/** Les répétitions (RRULE) ne sont pas dépliées : seule la première occurrence est lue. */
export function parseIcal(content: string, timezone: string): IcalEvent[] {
  if (!/^BEGIN:VCALENDAR/m.test(content)) throw new VehicleRuleError('ICAL_INVALID');
  const blocks = content
    .replace(/\r?\n[ \t]/g, '')
    .split(/^BEGIN:VEVENT\r?$/m)
    .slice(1);
  return blocks.flatMap((block) => {
    const field = (name: string) =>
      new RegExp(`^${name}((?:;[^:\\r\\n]*)?):(.*)$`, 'm').exec(block.split('END:VEVENT')[0]);
    const start = field('DTSTART');
    if (!start || field('STATUS')?.[2].trim() === 'CANCELLED') return [];
    const startAt = parseDate(start[2], start[1], timezone);
    if (!startAt) return [];
    const end = field('DTEND');
    const endAt = end ? parseDate(end[2], end[1], timezone) : new Date(startAt.getTime() + DAY_MS);
    if (!endAt || endAt <= startAt) return [];
    const title = field('SUMMARY')?.[2].trim();
    return { title: title ? unescapeText(title) : null, startAt, endAt };
  });
}
