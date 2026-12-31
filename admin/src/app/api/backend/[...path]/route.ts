import { type NextRequest, NextResponse } from 'next/server';
import { isForwardable, isSameOrigin, safeDisposition } from '@/lib/proxy-policy';
import {
  ACCESS_COOKIE,
  apiUrl,
  clearSession,
  clientHeaders,
  REFRESH_COOKIE,
  renew,
  type Tokens,
  writeSession,
} from '@/lib/session';

const problem = (status: number, code: string, message: string) =>
  NextResponse.json({ statusCode: status, code, message }, { status });

async function forward(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await params;
  if (!isForwardable(request.method, path)) return problem(404, 'NOT_FOUND', 'Adresse inconnue.');
  if (request.method !== 'GET' && !isSameOrigin(request.headers)) {
    return problem(403, 'ORIGIN_FORBIDDEN', 'Origine refusée.');
  }
  const body = request.method === 'GET' ? undefined : await request.text();
  const url = `${apiUrl(path.map(encodeURIComponent).join('/'))}${request.nextUrl.search}`;
  const call = (accessToken: string) =>
    fetch(url, {
      method: request.method,
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...(body && { 'content-type': 'application/json' }),
        ...clientHeaders(request.headers),
      },
      body: body || undefined,
      cache: 'no-store',
      redirect: 'manual',
    });

  try {
    const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
    const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
    let answer = accessToken ? await call(accessToken) : null;
    let renewed: Tokens | null = null;
    if ((!answer || answer.status === 401) && refreshToken) {
      renewed = await renew(refreshToken, request.headers);
      if (renewed) answer = await call(renewed.accessToken);
    }
    if (!answer || answer.status === 401) {
      const response = problem(401, 'SESSION_EXPIRED', 'Votre session a expiré. Reconnectez-vous.');
      clearSession(response);
      return response;
    }
    const response = relay(answer);
    if (renewed) writeSession(response, renewed);
    return response;
  } catch {
    return problem(503, 'API_UNREACHABLE', 'Le service ne répond pas. Réessayez dans un instant.');
  }
}

function relay(answer: Response): NextResponse {
  const headers = new Headers({
    'cache-control': 'private, no-store',
    'content-security-policy': "default-src 'none'; sandbox",
  });
  const type = answer.headers.get('content-type');
  if (type) headers.set('content-type', type);
  const disposition = safeDisposition(type, answer.headers.get('content-disposition'));
  if (disposition && answer.status !== 204) headers.set('content-disposition', disposition);
  return new NextResponse(answer.status === 204 ? null : answer.body, {
    status: answer.status,
    headers,
  });
}

export { forward as DELETE, forward as GET, forward as PATCH, forward as POST, forward as PUT };
