export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface Answer<T> {
  data: T;
  /** Réponse en fichier : elle se télécharge. */
  file?: { blob: Blob; name: string };
}

/** Une photo publique passe aussi par notre serveur : la page ne parle qu'à lui. */
export function backendUrl(url: string): string {
  const path = /^https?:/.test(url) ? new URL(url).pathname : url;
  return `/api/backend${path}`;
}

const fileName = (disposition: string | null) =>
  /filename="?([^";]+)"?/.exec(disposition ?? '')?.[1] ?? 'wayicar';

export async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<Answer<T>> {
  const response = await fetch(`/api/backend${path}`, {
    method: init.method ?? 'GET',
    ...(init.body !== undefined && {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(init.body),
    }),
  });
  if (response.status === 204) return { data: undefined as T };
  const disposition = response.headers.get('content-disposition');
  const json = response.headers.get('content-type')?.includes('json');
  if (response.ok && (!json || disposition)) {
    return { data: undefined as T, file: { blob: await response.blob(), name: fileName(disposition) } };
  }
  const text = await response.text();
  const data = text ? JSON.parse(text) : undefined;
  if (response.ok) return { data };
  if (response.status === 401) location.assign('/connexion');
  if (data?.code === 'MFA_SETUP_REQUIRED') location.assign('/securite');
  throw new ApiError(response.status, data?.code ?? 'UNKNOWN', data?.message ?? 'Une erreur est survenue.');
}

export function download({ blob, name }: { blob: Blob; name: string }): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
