const HOUR_MS = 3_600_000;

export const isOverdue = (slaDueAt: Date | null, now: Date) =>
  slaDueAt !== null && now.getTime() >= slaDueAt.getTime();

/** Escalade automatique au dépassement du SLA (MFC-11C §6) : niveau suivant, nouvelle échéance. */
export function escalate(
  level: number,
  now: Date,
  escalationHours: number,
): { level: number; slaDueAt: Date } {
  return { level: level + 1, slaDueAt: new Date(now.getTime() + escalationHours * HOUR_MS) };
}

/** Temps restant gelé par une suspension. */
export function suspendSla(slaDueAt: Date, now: Date): number {
  return Math.max(0, slaDueAt.getTime() - now.getTime());
}

export function resumeSla(remainingMs: number | null, now: Date): Date | null {
  return remainingMs === null ? null : new Date(now.getTime() + remainingMs);
}

export const isInfoOverdue = (infoDueAt: Date | null, now: Date) =>
  infoDueAt !== null && now.getTime() >= infoDueAt.getTime();
