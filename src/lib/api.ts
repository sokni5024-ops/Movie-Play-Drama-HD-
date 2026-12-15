const AUTH_TOKEN_KEY = 'mpdh_auth_token';

function readStoredAuthToken(): string | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(AUTH_TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

let authToken: string | null = readStoredAuthToken();

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '')
  .trim()
  .replace(/\/+$/, '');

function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE ? `${API_BASE}${path.startsWith('/') ? path : `/${path}`}` : path;
}

export function setAuthToken(token: string | null): void {
  authToken = token;
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (token) sessionStorage.setItem(AUTH_TOKEN_KEY, token);
      else sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

export function generateIdempotencyKey(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}

export function getVisitorSessionId(): string {
  try {
    const key = 'mpdh_visitor_id';
    let id = sessionStorage.getItem(key);
    if (!id) {
      id = `vis-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      sessionStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `vis-anon-${Date.now()}`;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    idempotencyKey?: string;
  } = {}
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  headers['X-Visitor-Id'] = getVisitorSessionId();

  try {
    const res = await fetch(resolveApiUrl(path), {
      method: options.method || 'GET',
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          (parsed && typeof parsed.error === 'string' && parsed.error) ||
          `Request failed (${res.status})`,
      };
    }
    return {
      ok: true,
      status: res.status,
      data: parsed as T,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function downloadAuthenticatedCsv(
  path: string,
  filename: string
): Promise<{ ok: boolean; error?: string }> {
  const headers: Record<string, string> = {};
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  try {
    const res = await fetch(resolveApiUrl(path), { headers, credentials: 'include' });
    if (!res.ok) {
      const txt = await res.text();
      return { ok: false, error: txt || `Export failed (${res.status})` };
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Download failed' };
  }
}
