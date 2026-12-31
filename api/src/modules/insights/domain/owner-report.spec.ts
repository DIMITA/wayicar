import { firstRun, nextRun, ReportFrequency, reportPeriod } from './owner-report';

describe('rapports programmés', () => {
  it('part le lundi pour la semaine écoulée', () => {
    // 7 janvier 2026 : mercredi.
    expect(firstRun(ReportFrequency.Weekly, '2026-01-07')).toBe('2026-01-12');
    expect(firstRun(ReportFrequency.Weekly, '2026-01-12')).toBe('2026-01-19');
    expect(reportPeriod(ReportFrequency.Weekly, '2026-01-12')).toEqual({
      from: '2026-01-05',
      to: '2026-01-11',
    });
  });

  it('part le premier du mois pour le mois écoulé', () => {
    expect(firstRun(ReportFrequency.Monthly, '2026-01-31')).toBe('2026-02-01');
    expect(reportPeriod(ReportFrequency.Monthly, '2026-03-01')).toEqual({
      from: '2026-02-01',
      to: '2026-02-28',
    });
  });

  it('ne rattrape pas chaque période manquée après une longue panne', () => {
    expect(nextRun(ReportFrequency.Monthly, '2026-05-14')).toBe('2026-06-01');
  });
});
