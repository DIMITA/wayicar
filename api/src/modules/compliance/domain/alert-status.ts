/** MFC-06H §7. « Aucune alerte » est l'absence d'alerte ouverte. */
export enum AlertStatus {
  UnderWatch = 'UNDER_WATCH',
  InReview = 'IN_REVIEW',
  ActionRequired = 'ACTION_REQUIRED',
  AccountSuspended = 'ACCOUNT_SUSPENDED',
  Closed = 'CLOSED',
}

const S = AlertStatus;
const TRANSITIONS: Record<AlertStatus, AlertStatus[]> = {
  [S.UnderWatch]: [S.InReview, S.ActionRequired, S.AccountSuspended, S.Closed],
  [S.InReview]: [S.UnderWatch, S.ActionRequired, S.AccountSuspended, S.Closed],
  [S.ActionRequired]: [S.InReview, S.AccountSuspended, S.Closed],
  [S.AccountSuspended]: [S.InReview, S.Closed],
  [S.Closed]: [],
};

export class AlertTransitionError extends Error {}

export const isOpenAlert = (status: AlertStatus) => status !== S.Closed;
export const OPEN_ALERT_STATUSES = Object.values(S).filter(isOpenAlert);

export function moveAlert(from: AlertStatus, to: AlertStatus): AlertStatus {
  if (!TRANSITIONS[from].includes(to)) throw new AlertTransitionError(`${from} → ${to}`);
  return to;
}
