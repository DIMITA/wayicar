export const share = (part: number, whole: number): number | null =>
  whole ? Math.round((part / whole) * 100) : null;

/** Évolution du dernier mois face au précédent, en %. */
export function growth(volumes: number[]): number | null {
  const [previous, last] = volumes.slice(-2);
  return volumes.length < 2 || !previous ? null : Math.round(((last - previous) / previous) * 100);
}

/** Droite des moindres carrés sur les mois connus, prolongée d'un mois. */
export function projection(volumes: number[]): number | null {
  const count = volumes.length;
  if (count < 3) return null;
  const meanX = (count - 1) / 2;
  const meanY = volumes.reduce((sum, value) => sum + value, 0) / count;
  const slope =
    volumes.reduce((sum, value, x) => sum + (x - meanX) * (value - meanY), 0) /
    volumes.reduce((sum, _, x) => sum + (x - meanX) ** 2, 0);
  return Math.max(0, Math.round(meanY + slope * (count - meanX)));
}
