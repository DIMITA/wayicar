import { createHash } from 'node:crypto';

/** Règles pures de l'en-tête Idempotency-Key (double envoi sur réseau instable). */
export type IdempotencyStatus = 'IN_PROGRESS' | 'COMPLETED';

export type ReplayDecision = 'REPLAY' | 'IN_PROGRESS' | 'MISMATCH';

const KEY_PATTERN = /^[A-Za-z0-9_\-:.]{1,100}$/;

export function isValidIdempotencyKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

/** Empreinte du corps (clés triées) et du contenu des fichiers envoyés. */
export function requestFingerprint(body: unknown, files: Buffer[]): string {
  const hash = createHash('sha256').update(stableJson(body ?? null));
  for (const file of files) hash.update('\0').update(createHash('sha256').update(file).digest());
  return hash.digest('hex');
}

/** Une clé déjà vue ne vaut que pour la même requête : sinon, c'est une erreur du client. */
export function replayDecision(
  existing: { requestHash: string; status: IdempotencyStatus },
  requestHash: string,
): ReplayDecision {
  if (existing.requestHash !== requestHash) return 'MISMATCH';
  return existing.status === 'COMPLETED' ? 'REPLAY' : 'IN_PROGRESS';
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
