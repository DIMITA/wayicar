import { parseIcal, toIcal } from './vehicle-ical';

const at = (value: string) => new Date(value);

describe('iCal (MFC-12C)', () => {
  it('écrit un calendrier lisible par les autres applications', () => {
    const text = toIcal(
      'Toyota Corolla',
      [
        {
          id: 'b1',
          title: 'Réservé ; départ, 9 h',
          startAt: at('2026-01-05T08:00:00Z'),
          endAt: at('2026-01-07T08:00:00Z'),
        },
      ],
      at('2026-01-01T00:00:00Z'),
    );
    expect(text).toContain('BEGIN:VCALENDAR\r\nVERSION:2.0');
    expect(text).toContain('UID:b1@wayicar');
    expect(text).toContain('DTSTART:20260105T080000Z');
    expect(text).toContain('SUMMARY:Réservé \\; départ\\, 9 h');
  });

  it('coupe les lignes de plus de 75 octets sans abîmer les accents', () => {
    const title = 'é'.repeat(80);
    const event = {
      id: 'x',
      title,
      startAt: at('2026-01-05T08:00:00Z'),
      endAt: at('2026-01-06T08:00:00Z'),
    };
    const text = toIcal('V', [event], at('2026-01-01T00:00:00Z'));
    for (const line of text.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(parseIcal(text, 'Africa/Porto-Novo')[0].title).toBe(title);
  });

  it('relit heures universelles, heures locales et journées entières', () => {
    const text = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'DTSTART:20260105T080000Z',
      'DTEND:20260105T100000Z',
      'SUMMARY:Révision',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;TZID=Africa/Porto-Novo:20260106T090000',
      'DTEND;TZID=Africa/Porto-Novo:20260106T100000',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20260110',
      'DTEND;VALUE=DATE:20260112',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    expect(parseIcal(text, 'Africa/Porto-Novo')).toEqual([
      { title: 'Révision', startAt: at('2026-01-05T08:00:00Z'), endAt: at('2026-01-05T10:00:00Z') },
      { title: null, startAt: at('2026-01-06T08:00:00Z'), endAt: at('2026-01-06T09:00:00Z') },
      // Minuit à Cotonou : 23 h la veille en temps universel.
      { title: null, startAt: at('2026-01-09T23:00:00Z'), endAt: at('2026-01-11T23:00:00Z') },
    ]);
  });

  it('compte un jour sans fin comme une journée et écarte les évènements annulés ou illisibles', () => {
    const event = (...lines: string[]) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'];
    const text = [
      'BEGIN:VCALENDAR',
      ...event('DTSTART;VALUE=DATE:20260110'),
      ...event('DTSTART:20260105T080000Z', 'DTEND:20260105T090000Z', 'STATUS:CANCELLED'),
      ...event('DTSTART:bientôt'),
      'END:VCALENDAR',
    ].join('\r\n');
    const events = parseIcal(text, 'Africa/Abidjan');
    expect(events).toEqual([
      { title: null, startAt: at('2026-01-10T00:00:00Z'), endAt: at('2026-01-11T00:00:00Z') },
    ]);
  });

  it('refuse un fichier qui n’est pas un calendrier', () => {
    expect(() => parseIcal('bonjour', 'Africa/Abidjan')).toThrow('ICAL_INVALID');
  });
});
