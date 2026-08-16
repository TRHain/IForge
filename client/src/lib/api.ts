const TOKEN_KEY = 'iforge_token';

export function getToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public payload?: unknown) {
    super(message);
  }
}

async function request<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(opts.headers as Record<string, string>) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(`/api${path}`, { ...opts, headers });
  const isJson = resp.headers.get('content-type')?.includes('application/json');
  const body = isJson ? await resp.json().catch(() => null) : await resp.text();

  if (!resp.ok) {
    const message = (isJson && body?.message) || `Request failed (${resp.status})`;
    throw new ApiError(message, resp.status, body);
  }
  return body as T;
}

export const api = {
  get: <T,>(path: string) => request<T>(path),
  post: <T,>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T,>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  del: <T,>(path: string) => request<T>(path, { method: 'DELETE' }),
};

export function wsUrl(path: string, params: Record<string, string>): string {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const qs = new URLSearchParams(params).toString();
  return `${proto}://${window.location.host}${path}?${qs}`;
}
