/** Ce que le navigateur peut demander à l'API à travers le serveur de l'administration. */
const READ_ONLY = [
  /^me$/,
  /^files\/[\w./-]+$/,
  /^contracts\/documents\/[\w-]+\/(pdf|proof|integrity)$/,
  /^disputes\/[\w-]+\/evidence\/[\w-]+\/file$/,
  /^bookings\/[\w-]+\/inspections\/[\w-]+\/media\/[\w-]+\/file$/,
  /^bookings\/[\w-]+\/messages\/[\w-]+\/file$/,
];
const MESSAGE = /^disputes\/[\w-]+\/messages$/;
const MFA = /^me\/mfa(\/confirm)?$/;

export function isForwardable(method: string, segments: readonly string[]): boolean {
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) return false;
  const path = segments.join('/');
  if (segments[0] === 'admin' && segments.length > 1) return true;
  if (MFA.test(path) || (method === 'POST' && MESSAGE.test(path))) return true;
  return method === 'GET' && READ_ONLY.some((pattern) => pattern.test(path));
}

/** Une écriture ne vient que de nos pages : même origine que le serveur (protection CSRF). */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get('origin');
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const INLINE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/json'];

/** Un fichier déposé par un utilisateur ne s'affiche que s'il ne peut rien exécuter. */
export function safeDisposition(contentType: string | null, disposition: string | null): string | null {
  const type = contentType?.split(';')[0]?.trim() ?? '';
  if (INLINE_TYPES.includes(type)) return disposition;
  return disposition?.startsWith('attachment') ? disposition : 'attachment';
}
