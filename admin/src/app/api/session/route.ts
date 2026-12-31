import { type NextRequest, NextResponse } from 'next/server';
import { isSameOrigin } from '@/lib/proxy-policy';
import {
  ACCESS_COOKIE,
  apiUrl,
  clearSession,
  clientHeaders,
  STAFF_ROLES,
  type Tokens,
  writeSession,
} from '@/lib/session';

const problem = (status: number, code: string, message: string) =>
  NextResponse.json({ statusCode: status, code, message }, { status });

const signOut = (accessToken: string, headers: Headers) =>
  fetch(apiUrl('auth/logout'), {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}`, ...clientHeaders(headers) },
  });

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers)) return problem(403, 'ORIGIN_FORBIDDEN', 'Origine refusée.');
  try {
    const { identifier, password, mfaCode } = await request.json();
    const login = await fetch(apiUrl('auth/login'), {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...clientHeaders(request.headers) },
      body: JSON.stringify({ identifier, password, ...(mfaCode && { mfaCode }) }),
      cache: 'no-store',
    });
    if (!login.ok) return NextResponse.json(await login.json(), { status: login.status });
    const tokens = (await login.json()) as Tokens;
    const me = await fetch(apiUrl('me'), {
      headers: { authorization: `Bearer ${tokens.accessToken}` },
      cache: 'no-store',
    });
    const { roles = [] } = (await me.json()) as { roles?: string[] };
    if (!roles.some((role) => STAFF_ROLES.includes(role))) {
      await signOut(tokens.accessToken, request.headers);
      return problem(403, 'STAFF_ONLY', 'Cet espace est réservé à l’équipe Wayicar.');
    }
    const response = NextResponse.json({ ok: true });
    writeSession(response, tokens);
    return response;
  } catch {
    return problem(503, 'API_UNREACHABLE', 'Le service ne répond pas. Réessayez dans un instant.');
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request.headers)) return problem(403, 'ORIGIN_FORBIDDEN', 'Origine refusée.');
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  if (accessToken) await signOut(accessToken, request.headers).catch(() => undefined);
  const response = new NextResponse(null, { status: 204 });
  clearSession(response);
  return response;
}
