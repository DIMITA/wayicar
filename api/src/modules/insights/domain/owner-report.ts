import { addDays, monthEnd, monthStart, StatsPeriod } from './owner-stats';

/** Rapports de MFC-12N : activité, argent, conformité et suivi du parc. */
export enum ReportType {
  Financial = 'FINANCIAL',
  Bookings = 'BOOKINGS',
  Performance = 'PERFORMANCE',
  Compliance = 'COMPLIANCE',
  Maintenance = 'MAINTENANCE',
  Reviews = 'REVIEWS',
  Incidents = 'INCIDENTS',
}

export enum ReportFormat {
  Csv = 'CSV',
  Xlsx = 'XLSX',
  Pdf = 'PDF',
  Json = 'JSON',
}

export enum ReportFrequency {
  Weekly = 'WEEKLY',
  Monthly = 'MONTHLY',
}

export const REPORT_TITLES: Record<ReportType, string> = {
  [ReportType.Financial]: 'Revenus',
  [ReportType.Bookings]: 'Réservations',
  [ReportType.Performance]: 'Performance des véhicules',
  [ReportType.Compliance]: 'Documents des véhicules',
  [ReportType.Maintenance]: 'Entretiens',
  [ReportType.Reviews]: 'Avis reçus',
  [ReportType.Incidents]: 'Litiges',
};

const weekday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Prochain lundi ou prochain premier du mois, toujours après `today`. */
export const firstRun = (frequency: ReportFrequency, today: string) =>
  frequency === ReportFrequency.Weekly
    ? addDays(today, 7 - weekday(today))
    : addDays(monthEnd(today), 1);

export const nextRun = firstRun;

/** Période close juste avant le jour d'envoi. */
export function reportPeriod(frequency: ReportFrequency, runOn: string): StatsPeriod {
  const to = addDays(runOn, -1);
  return { from: frequency === ReportFrequency.Weekly ? addDays(runOn, -7) : monthStart(to), to };
}
