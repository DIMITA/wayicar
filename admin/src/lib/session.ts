import 'server-only';
import type { NextResponse } from 'next/server';

export const ACCESS_COOKIE = 'wayicar_admin_access';
export const REFRESH_COOKIE = 'wayicar_admin_refresh';
export const STAFF_ROLES = ['ADMIN', 'SUPPORT'];

const REFRESH_DAYS = 30;
/** Les appels parallèles d'une page partagent le même renouvellement : le jeton ne sert qu'une fois. */
const SHARED_RENEWAL_MS = 30_000;

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export const apiUrl = (path: string) =>
  `${(process.env.API_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '')}/${path}`;

const cookie = { httpOnly: true, secure: true, sameSite: 'strict', path: '/' } as const;

export function writeSession(response: NextResponse, tokens: Tokens): void {
  const maxAge = REFRESH_DAYS * 86_400;
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, { ...cookie, maxAge });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...cookie, maxAge });
}

export function clearSession(response: NextResponse): void {
  response.cookies.set(ACCESS_COOKIE, '', { ...cookie, maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, '', { ...cookie, maxAge: 0 });
}

/** L'API voit l'adresse et le navigateur de la personne, pas ceux de ce serveur (journal d'audit). */
export function clientHeaders(headers: Headers): Record<string, string> {
  const forwarded: Record<string, string> = {};
  for (const name of ['user-agent', 'x-forwarded-for']) {
    const value = headers.get(name);
    if (value) forwarded[name] = value;
  }
  return forwarded;
}

const renewals = new Map<string, Promise<Tokens | null>>();

export function renew(refreshToken: string, headers: Headers): Promise<Tokens | null> {
  const running = renewals.get(refreshToken);
  if (running) return running;
  const renewal = requestTokens(refreshToken, headers);
  renewals.set(refreshToken, renewal);
  setTimeout(() => renewals.delete(refreshToken), SHARED_RENEWAL_MS).unref();
  return renewal;
}

async function requestTokens(refreshToken: string, headers: Headers): Promise<Tokens | null> {
  const response = await fetch(apiUrl('auth/refresh'), {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...clientHeaders(headers) },
    body: JSON.stringify({ refreshToken }),
    cache: 'no-store',
  });
  return response.ok ? ((await response.json()) as Tokens) : null;
}
