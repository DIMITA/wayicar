import { sha256Hex } from '../../../common/crypto/sha256';

export const FIRST_HASH = '0'.repeat(64);
const MAX_TEXT = 500;
const SECRET_KEY =
  /password|secret|token|code$|otp|phone|email|deviceId|accountNumber|cardNumber|recipient/i;

type Plain = Record<string, unknown>;

/** Clés triées : PostgreSQL ne garde pas l'ordre des champs JSON. */
function canonical(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, item]) => [key, canonical(item)]),
    );
  }
  return value;
}

/** Empreinte de tout le contenu de la ligne, empreinte précédente comprise. */
export function auditHash(event: object): string {
  const { id: _, hash: __, ...content } = event as Plain;
  return sha256Hex(JSON.stringify(canonical(content)));
}

/** Première ligne dont l'empreinte ne correspond pas, null si la chaîne est intacte. */
export function brokenLink(
  events: { id: number; previousHash: string; hash: string }[],
  previous = FIRST_HASH,
): number | null {
  for (const event of events) {
    if (event.previousHash !== previous || auditHash(event) !== event.hash) return event.id;
    previous = event.hash;
  }
  return null;
}

/** RM08, RM09, RM17 : jamais de secret ni de coordonnée dans le journal. */
export function auditInput(body: unknown): Plain {
  const clean = (value: unknown): unknown => {
    if (typeof value === 'string') {
      return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value;
    }
    if (Array.isArray(value)) return value.slice(0, 50).map(clean);
    if (value && typeof value === 'object') return auditInput(value);
    return value;
  };
  if (!body || typeof body !== 'object') return {};
  return Object.fromEntries(
    Object.entries(body).map(([key, value]) => [key, SECRET_KEY.test(key) ? '***' : clean(value)]),
  );
}

export const objectOf = (params: Record<string, unknown>): string | null => {
  const id = params.id ?? params.key ?? Object.values(params)[0];
  return typeof id === 'string' ? id.slice(0, 100) : null;
};
