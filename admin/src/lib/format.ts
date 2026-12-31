const NBSP = '\u00a0';
const day = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });
const moment = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

export const formatNumber = (value: number) =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value).replace(/\s/g, NBSP);
export const formatMoney = (value: number) => `${formatNumber(value)}${NBSP}FCFA`;
export const formatDay = (value: string) =>
  day.format(new Date(/^\d{4}-\d\d-\d\d$/.test(value) ? `${value}T12:00:00` : value));
export const formatMoment = (value: string) => moment.format(new Date(value));
export const formatIndicator = (value: number, unit: string) =>
  unit === 'FCFA' ? formatMoney(value) : `${formatNumber(value)}${unit && NBSP + unit}`;
