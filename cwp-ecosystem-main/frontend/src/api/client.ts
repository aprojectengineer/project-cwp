const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function getCsrfToken(): Promise<string> {
  const response = await fetch(`${API_BASE}/api/csrf-token`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Could not obtain security token');
  const data = await response.json();
  if (!data.csrfToken) throw new Error('Security token missing');
  return data.csrfToken;
}

export async function api<T = any>(
  path: string,
  init?: RequestInit & { json?: unknown }
): Promise<T> {
  const method = (init?.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string>),
  };

  if (method !== 'GET' && method !== 'HEAD') {
    headers['X-CSRF-Token'] = await getCsrfToken();
    if (init?.json !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }

  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export function jobsUrl(params: Record<string, string | number | boolean | undefined>) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== false) sp.set(k, String(v));
  });
  const q = sp.toString();
  return `/api/jobs${q ? `?${q}` : ''}`;
}
