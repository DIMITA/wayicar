export interface Demand {
  weekday: number;
  hour: number;
  requests: number;
}

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** Une ligne par jour, du lundi au dimanche, par tranche de deux heures. */
export function demandGrid(demand: Demand[]): { day: string; slots: number[] }[] {
  return WEEK.map((weekday) => ({
    day: DAYS[weekday]!,
    slots: Array.from({ length: 12 }, (_, slot) =>
      demand
        .filter((entry) => entry.weekday % 7 === weekday && Math.floor(entry.hour / 2) === slot)
        .reduce((total, entry) => total + entry.requests, 0),
    ),
  }));
}

/** Période par défaut : les `days` derniers jours, aujourd'hui compris. */
export function lastDays(days: number, today = new Date()): { from: string; to: string } {
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  return { from: iso(new Date(today.getTime() - (days - 1) * 86_400_000)), to: iso(today) };
}
