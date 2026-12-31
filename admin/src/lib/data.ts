import { type Condition } from '@/config/types';

export type Row = Record<string, unknown>;

export function get(source: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((value, key) => (value as Row | null | undefined)?.[key], source);
}

/** Une liste paginée ou une liste simple se lisent de la même façon. */
export function rowsOf(data: unknown): Row[] {
  if (Array.isArray(data)) return data as Row[];
  const items = (data as { items?: unknown } | null)?.items;
  return Array.isArray(items) ? (items as Row[]) : [];
}

export const meets = (row: Row, conditions: Condition[] = []) =>
  conditions.every(({ key, in: allowed, notIn }) => {
    const value = get(row, key) ?? null;
    return (!allowed || allowed.includes(value)) && (!notIn || !notIn.includes(value));
  });

/** Écran de l'administration (`#`), route hors `/admin` (`~`) ou route de l'administration. */
export const targetOf = (route: string) =>
  route.startsWith('#') || route.startsWith('~') ? route.slice(1) : `/admin${route}`;

/**
 * `/users/{id}/suspend` et la ligne donnent l'adresse à appeler. Un paramètre vient d'un champ
 * du formulaire (`$role`), d'une valeur fixe (`=owner`) ou de la ligne.
 */
export function routePath(
  route: string,
  row: Row,
  params: Record<string, string> = {},
  values: Row = {},
): string {
  return targetOf(route).replace(/\{(\w+)\}/g, (_, name: string) => {
    const source = params[name] ?? name;
    const value =
      values[`$${name}`] ?? (source.startsWith('=') ? source.slice(1) : get(row, source));
    if (value === undefined || value === null || value === '') {
      throw new Error(`Paramètre « ${name} » absent.`);
    }
    return encodeURIComponent(String(value));
  });
}

export function toQuery(values: Record<string, string | string[] | undefined>): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    for (const item of Array.isArray(value) ? value : [value]) if (item) query.append(name, item);
  }
  const text = query.toString();
  return text && `?${text}`;
}
