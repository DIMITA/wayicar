type FetchOpts = {
  adminId: string;
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
};

export async function adminFetch<T = unknown>(path: string, opts: FetchOpts): Promise<T> {
  const base = process.env.API_BASE_URL;
  const token = process.env.ADMIN_SERVICE_TOKEN;
  if (!base) throw new Error('API_BASE_URL is not set');
  if (!token) throw new Error('ADMIN_SERVICE_TOKEN is not set');

  const res = await fetch(`${base}${path}`, {
    method: opts.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Service-Token': token,
      'X-Admin-Id': opts.adminId,
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`admin-api ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}
