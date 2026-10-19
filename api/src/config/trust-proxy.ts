/** Valeur Express de `trust proxy` : false, true, nombre de proxys ou liste d'adresses / sous-réseaux. */
export function parseTrustProxy(raw: string): boolean | number | string {
  const value = raw.trim();
  if (value === '' || value === 'false') return false;
  if (value === 'true') return true;
  if (/^\d+$/.test(value)) return Number(value);
  return value;
}
