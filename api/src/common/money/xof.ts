const NBSP = ' ';

/** « 35 000 FCFA » avec espaces insécables. XOF n'a pas de décimales. */
export function formatXof(amount: number): string {
  const digits = Math.trunc(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return `${digits}${NBSP}FCFA`;
}
