import { ClosedPeriod } from './vehicle-calendar';
import { VehicleRuleError } from './vehicle-rule-error';

const WEEK_MS = 7 * 86_400_000;
const MAX_OCCURRENCES = 53;
const SOON_DAYS = 30;
const SOON_KM = 500;

export interface Recurrence {
  everyWeeks: number;
  /** Dernier jour possible d'un début, AAAA-MM-JJ. */
  until: string;
}

export function occurrences(period: ClosedPeriod, recurrence: Recurrence): ClosedPeriod[] {
  const step = recurrence.everyWeeks * WEEK_MS;
  const last = Date.parse(`${recurrence.until}T23:59:59Z`);
  const count = Math.floor((last - period.startAt.getTime()) / step) + 1;
  const duration = period.endAt.getTime() - period.startAt.getTime();
  if (count < 1 || count > MAX_OCCURRENCES || duration > step) {
    throw new VehicleRuleError('RECURRENCE_INVALID', { max: MAX_OCCURRENCES });
  }
  return Array.from({ length: count }, (_, index) => ({
    startAt: new Date(period.startAt.getTime() + index * step),
    endAt: new Date(period.endAt.getTime() + index * step),
  }));
}

export interface ServicePlanTerms {
  everyMonths: number | null;
  everyKm: number | null;
  lastDoneOn: string;
  lastDoneKm: number | null;
}

/** Même jour, ou dernier jour du mois quand il n'existe pas. */
function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export const nextServiceDue = (plan: ServicePlanTerms) => ({
  dueOn: plan.everyMonths === null ? null : addMonths(plan.lastDoneOn, plan.everyMonths),
  dueKm: plan.everyKm === null ? null : (plan.lastDoneKm ?? 0) + plan.everyKm,
});

export type ServiceDueState = 'OK' | 'SOON' | 'OVERDUE';

export function serviceDueState(
  plan: ServicePlanTerms,
  today: string,
  mileageKm: number | null,
): ServiceDueState {
  const { dueOn, dueKm } = nextServiceDue(plan);
  const km = dueKm === null || mileageKm === null ? null : dueKm - mileageKm;
  const days =
    dueOn === null ? null : Math.round((Date.parse(dueOn) - Date.parse(today)) / 86_400_000);
  if ((days !== null && days <= 0) || (km !== null && km <= 0)) return 'OVERDUE';
  if ((days !== null && days <= SOON_DAYS) || (km !== null && km <= SOON_KM)) return 'SOON';
  return 'OK';
}
