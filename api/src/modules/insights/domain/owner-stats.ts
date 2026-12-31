import { BookingParty, BookingStatus } from '../../bookings/domain/booking-status';

const DAY_MS = 86_400_000;
/** Au-delà, la courbe des revenus passe des jours aux mois. */
const MAX_DAILY_POINTS = 62;

/** Dates locales incluses, AAAA-MM-JJ. */
export interface StatsPeriod {
  from: string;
  to: string;
}

export interface BookingFact {
  id: string;
  vehicleId: string;
  status: BookingStatus;
  instantBooking: boolean;
  createdAt: Date;
  acceptedAt: Date | null;
  refusedAt: Date | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  cancelledBy: BookingParty | null;
  startAt: Date;
  endAt: Date;
}

export interface FleetVehicle {
  id: string;
  /** Présence dans le parc : dates incluses. */
  since: string;
  until: string | null;
}

/** Mouvement d'argent du propriétaire un jour donné, remboursements déduits. */
export interface EarningFact {
  date: string;
  vehicleId: string;
  net: number;
  commission: number;
  fees: number;
}

const RENTED = [
  BookingStatus.Confirmed,
  BookingStatus.InProgress,
  BookingStatus.Completed,
  BookingStatus.Disputed,
];

const time = (date: string) => Date.parse(`${date}T00:00:00Z`);
const isoDay = (value: number) => new Date(value).toISOString().slice(0, 10);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : null);

export const addDays = (date: string, days: number) => isoDay(time(date) + days * DAY_MS);
export const daysIn = (period: StatsPeriod) =>
  Math.max(0, (time(period.to) - time(period.from)) / DAY_MS + 1);
export const datesOf = (period: StatsPeriod) =>
  Array.from({ length: daysIn(period) }, (_, index) => addDays(period.from, index));

export const monthStart = (date: string) => `${date.slice(0, 7)}-01`;
export function monthEnd(date: string): string {
  const [year, month] = date.split('-').map(Number);
  return isoDay(Date.UTC(year, month, 0));
}

/** Mois entier : mois précédent entier. Sinon : même nombre de jours, juste avant. */
export function previousPeriod(period: StatsPeriod): StatsPeriod {
  const to = addDays(period.from, -1);
  const wholeMonth = period.from === monthStart(period.from) && period.to === monthEnd(period.from);
  return { from: wholeMonth ? monthStart(to) : addDays(period.from, -daysIn(period)), to };
}

/** Variation en pourcentage ; null quand la période de référence est vide. */
export function evolution(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

export const isRented = (fact: Pick<BookingFact, 'status'>) => RENTED.includes(fact.status);

/** Part de la location qui tombe dans la période, en jours. */
function rentedDaysWithin(fact: BookingFact, period: StatsPeriod): number {
  const start = Math.max(fact.startAt.getTime(), time(period.from));
  const end = Math.min(fact.endAt.getTime(), time(period.to) + DAY_MS);
  return Math.max(0, end - start) / DAY_MS;
}

export function occupancy(facts: BookingFact[], vehicles: FleetVehicle[], period: StatsPeriod) {
  const rented = sum(facts.filter(isRented).map((fact) => rentedDaysWithin(fact, period)));
  const availableDays = sum(
    vehicles.map((vehicle) =>
      daysIn({
        from: vehicle.since > period.from ? vehicle.since : period.from,
        to: vehicle.until && vehicle.until < period.to ? vehicle.until : period.to,
      }),
    ),
  );
  const percent = share(rented, availableDays);
  return {
    rentedDays: Math.round(rented * 10) / 10,
    availableDays,
    percent: percent === null ? null : Math.min(100, percent),
  };
}

/** Demandes soumises à l'accord du propriétaire ; une demande retirée par le locataire est neutre. */
export function acceptance(facts: BookingFact[]) {
  const asked = facts.filter((fact) => !fact.instantBooking);
  const accepted = asked.filter((fact) => fact.acceptedAt).length;
  const refused = asked.filter((fact) => fact.refusedAt).length;
  const unanswered = asked.filter(
    (fact) => fact.status === BookingStatus.Expired && !fact.acceptedAt,
  ).length;
  return {
    accepted,
    refused,
    unanswered,
    percent: share(accepted, accepted + refused + unanswered),
  };
}

export function responseMinutes(facts: BookingFact[]): number | null {
  const delays = facts
    .filter((fact) => !fact.instantBooking)
    .map((fact) => ({ asked: fact.createdAt, answered: fact.acceptedAt ?? fact.refusedAt }))
    .filter((delay) => delay.answered)
    .map((delay) => (delay.answered!.getTime() - delay.asked.getTime()) / 60_000);
  return delays.length ? Math.round(sum(delays) / delays.length) : null;
}

export function cancellations(facts: BookingFact[]) {
  const confirmed = facts.filter((fact) => fact.confirmedAt);
  const by = (party: BookingParty) => confirmed.filter((fact) => fact.cancelledBy === party).length;
  const byOwner = by(BookingParty.Owner);
  const byRenter = by(BookingParty.Renter);
  return {
    confirmed: confirmed.length,
    byOwner,
    byRenter,
    ownerPercent: share(byOwner, confirmed.length),
    renterPercent: share(byRenter, confirmed.length),
  };
}

export function earningsTotals(earnings: EarningFact[]) {
  const net = sum(earnings.map((earning) => earning.net));
  const commission = sum(earnings.map((earning) => earning.commission));
  const fees = sum(earnings.map((earning) => earning.fees));
  return { gross: net + commission + fees, commission, fees, net };
}

export const earningsWithin = (earnings: EarningFact[], period: StatsPeriod) =>
  earnings.filter((earning) => period.from <= earning.date && earning.date <= period.to);

export function revenueSeries(earnings: EarningFact[], period: StatsPeriod) {
  const unit = daysIn(period) <= MAX_DAILY_POINTS ? ('DAY' as const) : ('MONTH' as const);
  const keyOf = (date: string) => (unit === 'DAY' ? date : date.slice(0, 7));
  const totals = new Map(datesOf(period).map((date) => [keyOf(date), 0]));
  for (const earning of earningsWithin(earnings, period)) {
    const key = keyOf(earning.date);
    totals.set(key, totals.get(key)! + earning.net);
  }
  return { unit, points: [...totals].map(([key, net]) => ({ key, net })) };
}

/** Jours d'arrêt entre deux locations qui se suivent sur un même véhicule. */
export function averageGapDays(facts: BookingFact[]): number | null {
  const rented = facts.filter(isRented).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const lastEnd = new Map<string, number>();
  const gaps: number[] = [];
  for (const fact of rented) {
    const previous = lastEnd.get(fact.vehicleId);
    if (previous !== undefined) gaps.push(Math.max(0, fact.startAt.getTime() - previous) / DAY_MS);
    lastEnd.set(fact.vehicleId, fact.endAt.getTime());
  }
  return gaps.length ? Math.round((sum(gaps) / gaps.length) * 10) / 10 : null;
}

/** Jours loués par jour de la semaine, du lundi au dimanche. */
export function weekdayActivity(facts: BookingFact[], period: StatsPeriod): number[] {
  const activity = [0, 0, 0, 0, 0, 0, 0];
  for (const fact of facts.filter(isRented)) {
    const from = isoDay(fact.startAt.getTime());
    const to = isoDay(fact.endAt.getTime() - 1);
    for (const date of datesOf({
      from: from > period.from ? from : period.from,
      to: to < period.to ? to : period.to,
    })) {
      activity[(new Date(time(date)).getUTCDay() + 6) % 7] += 1;
    }
  }
  return activity;
}

export function medianOf(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}
