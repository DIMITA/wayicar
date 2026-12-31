import { nextServiceDue, occurrences, serviceDueState } from './vehicle-planning';

const at = (value: string) => new Date(value);

describe('blocages récurrents (MFC-12C)', () => {
  const period = { startAt: at('2026-01-05T08:00:00Z'), endAt: at('2026-01-05T18:00:00Z') };

  it('répète chaque semaine jusqu’à la date de fin incluse', () => {
    const dates = occurrences(period, { everyWeeks: 1, until: '2026-01-19' }).map((item) =>
      item.startAt.toISOString().slice(0, 10),
    );
    expect(dates).toEqual(['2026-01-05', '2026-01-12', '2026-01-19']);
  });

  it('espace de plusieurs semaines et garde la durée', () => {
    const [, second] = occurrences(period, { everyWeeks: 2, until: '2026-01-31' });
    expect(second).toEqual({
      startAt: at('2026-01-19T08:00:00Z'),
      endAt: at('2026-01-19T18:00:00Z'),
    });
  });

  it('refuse une période plus longue que l’intervalle ou une série trop longue', () => {
    const long = { startAt: period.startAt, endAt: at('2026-01-13T08:00:00Z') };
    expect(() => occurrences(long, { everyWeeks: 1, until: '2026-03-01' })).toThrow(
      'RECURRENCE_INVALID',
    );
    expect(() => occurrences(period, { everyWeeks: 1, until: '2028-01-01' })).toThrow(
      'RECURRENCE_INVALID',
    );
  });
});

describe('entretiens planifiés (MFC-12I)', () => {
  const plan = { everyMonths: 6, everyKm: 10_000, lastDoneOn: '2026-08-31', lastDoneKm: 40_000 };

  it('calcule la prochaine échéance en date et en kilomètres', () => {
    expect(nextServiceDue(plan)).toEqual({ dueOn: '2027-02-28', dueKm: 50_000 });
    expect(nextServiceDue({ ...plan, everyMonths: null })).toEqual({ dueOn: null, dueKm: 50_000 });
  });

  it.each([
    ['2026-10-01', 41_000, 'OK'],
    ['2027-02-10', 41_000, 'SOON'],
    ['2027-03-01', 41_000, 'OVERDUE'],
    ['2026-10-01', 49_600, 'SOON'],
    ['2026-10-01', 50_000, 'OVERDUE'],
    ['2026-10-01', null, 'OK'],
  ])('le %s à %s km : %s', (today, mileage, expected) => {
    expect(serviceDueState(plan, today, mileage)).toBe(expected);
  });
});
